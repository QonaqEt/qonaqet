using MongoDB.Bson;
using MongoDB.Driver;
using Qonaqet.Application.Abstractions.Persistence;

namespace Qonaqet.Infrastructure.Persistence.Mongo.Repositories;

/// <summary>Aqreqat sorğular (Mongo aggregation); yalnız saylar və cəmlər, heç bir sənəd/şəxs qaytarılmır.</summary>
public sealed class SocialStatsReader(IMongoDatabase database) : ISocialStatsReader
{
    private static readonly BsonDocument NotDeleted = new("isDeleted", false);

    /// <summary>Qonaqlıq = təhvil verilmiş claim və ya bu müddətdə ən azı bir dəfə istifadə olunmuş hədiyyə (geri alma yazıları sayılmır).</summary>
    public async Task<long> CountRedeemedClaimsSinceAsync(DateTimeOffset since, CancellationToken cancellationToken)
    {
        var claims = await Claims.CountDocumentsAsync(
            new BsonDocument { { "isDeleted", false }, { "status", "Redeemed" }, { "redeemedAt", new BsonDocument("$gte", since.UtcDateTime) } },
            cancellationToken: cancellationToken).ConfigureAwait(false);
        var gifts = await GiftRedemptions.Aggregate()
            .Match(new BsonDocument
            {
                { "isDeleted", false },
                { "reversesRedemptionId", BsonNull.Value },
                { "createdAt", new BsonDocument("$gte", since.UtcDateTime) },
            })
            .Group(new BsonDocument("_id", "$giftId"))
            .Count()
            .FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);
        return claims + (gifts?.Count ?? 0);
    }

    /// <summary>
    /// Qonaq olunmuş fərqli insanlar: claim alıcıları və istifadə olunmuş hədiyyələrin alıcıları (hesab, yoxdursa email, o da yoxdursa hədiyyənin özü).
    /// Hesaba bağlı hədiyyə alıcısı ilə eyni insanın claim-i bir dəfə sayılır.
    /// </summary>
    public async Task<long> CountPeopleTreatedAsync(CancellationToken cancellationToken)
    {
        var giftRecipients = new BsonArray
        {
            new BsonDocument("$match", new BsonDocument { { "isDeleted", false }, { "reversesRedemptionId", BsonNull.Value } }),
            new BsonDocument("$group", new BsonDocument("_id", "$giftId")),
            new BsonDocument("$lookup", new BsonDocument { { "from", GiftCollectionNames.Gifts }, { "localField", "_id" }, { "foreignField", "_id" }, { "as", "gift" } }),
            new BsonDocument("$unwind", "$gift"),
            new BsonDocument("$project", new BsonDocument
            {
                { "_id", 0 },
                { "person", new BsonDocument("$ifNull", new BsonArray { "$gift.recipientUserId", "$gift.recipientEmail", "$_id" }) },
            }),
        };
        var result = await Claims.Aggregate()
            .Match(new BsonDocument { { "isDeleted", false }, { "status", "Redeemed" } })
            .Project(new BsonDocument { { "_id", 0 }, { "person", "$recipientUserId" } })
            .AppendStage<BsonDocument>(new BsonDocument("$unionWith", new BsonDocument { { "coll", GiftCollectionNames.GiftRedemptions }, { "pipeline", giftRecipients } }))
            .Group(new BsonDocument("_id", "$person"))
            .Count()
            .FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);
        return result?.Count ?? 0;
    }

    public Task<long> CountActiveBusinessesAsync(CancellationToken cancellationToken) =>
        database.GetCollection<BsonDocument>(BusinessCollectionNames.Businesses)
            .CountDocumentsAsync(new BsonDocument { { "isDeleted", false }, { "status", "Active" } }, cancellationToken: cancellationToken);

    public async Task<IReadOnlyList<PoolSummaryRow>> PoolSummaryAsync(CancellationToken cancellationToken)
    {
        var pools = await database.GetCollection<BsonDocument>(CategoryCollectionNames.Pools).Find(NotDeleted).ToListAsync(cancellationToken).ConfigureAwait(false);
        var donated = await database.GetCollection<BsonDocument>(DonationCollectionNames.PoolDonations).Aggregate()
            .Match(new BsonDocument { { "isDeleted", false }, { "status", "Confirmed" } })
            .Group(new BsonDocument { { "_id", "$poolId" }, { "sum", new BsonDocument("$sum", "$amountQepik") } })
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        var treats = await Claims.Aggregate()
            .Match(new BsonDocument { { "isDeleted", false }, { "status", "Redeemed" }, { "source", "Pool" } })
            .Group(new BsonDocument { { "_id", "$poolId" }, { "count", new BsonDocument("$sum", 1) } })
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        var donatedByPool = donated.ToDictionary(d => d["_id"].AsGuid, d => d["sum"].ToInt64());
        var treatsByPool = treats.Where(t => !t["_id"].IsBsonNull).ToDictionary(t => t["_id"].AsGuid, t => t["count"].ToInt64());

        return [.. pools
            .GroupBy(p => p["categoryId"].AsGuid)
            .Select(g => new PoolSummaryRow(
                g.Key,
                g.Sum(p => p["balanceQepik"].ToInt64() - p["reservedQepik"].ToInt64()),
                g.Sum(p => donatedByPool.GetValueOrDefault(p["_id"].AsGuid)),
                g.Sum(p => treatsByPool.GetValueOrDefault(p["_id"].AsGuid))))];
    }

    private IMongoCollection<BsonDocument> Claims => database.GetCollection<BsonDocument>(SocialCollectionNames.Claims);

    private IMongoCollection<BsonDocument> GiftRedemptions => database.GetCollection<BsonDocument>(GiftCollectionNames.GiftRedemptions);
}
