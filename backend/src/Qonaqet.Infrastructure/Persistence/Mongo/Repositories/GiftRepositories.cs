using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using MongoDB.Driver;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Common;
using Qonaqet.Application.Features.Gifts.Commands.CreateGift;
using Qonaqet.Application.Features.Gifts.Common;
using Qonaqet.Application.Features.Gifts.Events;
using Qonaqet.Domain.Businesses;
using Qonaqet.Domain.Gifts;
using Qonaqet.Infrastructure.Identity;
using Qonaqet.SharedKernel;

namespace Qonaqet.Infrastructure.Persistence.Mongo.Repositories;

public sealed class GiftRepository(MongoContext context, IAggregateTracker tracker, IOutbox outbox, IClock clock)
    : SoftDeleteRepository<Gift, GiftId>(context, tracker, outbox, clock, GiftCollectionNames.Gifts), IGiftRepository
{
    public async Task<bool> TryReplaceAsync(Gift gift, long expectedVersion, CancellationToken cancellationToken)
    {
        try
        {
            return await TryReplaceAsync(gift, Filter.Eq(x => x.Version, expectedVersion), cancellationToken).ConfigureAwait(false);
        }
        catch (MongoException ex) when (Context.Session is not null && ex.HasErrorLabel("TransientTransactionError"))
        {
            // Paralel tranzaksiya eyni hədiyyəni elə indi dəyişir (WriteConflict): bu cəhd uduzdu.
            return false;
        }
    }

    public async Task<PagedResult<Gift>> SearchForAdminAsync(
        string? email, Guid? senderUserId, bool includeDeleted, PageRequest page, CancellationToken cancellationToken)
    {
        var any = new List<FilterDefinition<Gift>>();
        if (!string.IsNullOrWhiteSpace(email))
        {
            any.Add(Filter.Eq(x => x.RecipientEmail, email));
        }

        if (senderUserId is { } sender)
        {
            any.Add(Filter.Eq(x => x.SenderUserId, sender));
        }

        var filter = any.Count switch
        {
            0 => Filter.Empty,
            1 => any[0],
            _ => Filter.Or(any),
        };
        if (!includeDeleted)
        {
            filter = Active(filter);
        }

        var find = Context.Session is { } session ? Collection.Find(session, filter) : Collection.Find(filter);
        var total = await find.CountDocumentsAsync(cancellationToken).ConfigureAwait(false);
        var items = await find.SortByDescending(x => x.CreatedAt).Skip(page.Skip).Limit(page.PageSize).ToListAsync(cancellationToken).ConfigureAwait(false);
        return new PagedResult<Gift>(items, total);
    }

    public async Task<Gift?> FindByLinkHashAsync(string linkTokenHash, CancellationToken cancellationToken) =>
        (await FindAsync(Filter.Eq(x => x.LinkTokenHash, linkTokenHash), cancellationToken).ConfigureAwait(false)).FirstOrDefault();

    public async Task<Gift?> FindByShortCodeAsync(string shortCodeHash, CancellationToken cancellationToken) =>
        (await FindAsync(Filter.Eq(x => x.ShortCodeHash, shortCodeHash), cancellationToken).ConfigureAwait(false)).FirstOrDefault();

    public async Task<IReadOnlyList<Gift>> ListSentAsync(Guid senderUserId, int limit, CancellationToken cancellationToken) =>
        await Collection.Find(Active(Filter.Eq(x => x.SenderUserId, senderUserId))).SortByDescending(x => x.CreatedAt).Limit(limit)
            .ToListAsync(cancellationToken).ConfigureAwait(false);

    public async Task<IReadOnlyList<Gift>> ListDueForDeliveryAsync(DateTimeOffset now, int limit, CancellationToken cancellationToken) =>
        await Collection.Find(Active(Filter.And(Filter.Eq(x => x.Status, GiftStatus.Scheduled), Filter.Lte(x => x.DeliverAt, now))))
            .SortBy(x => x.DeliverAt).Limit(limit).ToListAsync(cancellationToken).ConfigureAwait(false);

    public async Task<IReadOnlyList<Gift>> ListRefundDueAsync(int limit, CancellationToken cancellationToken) =>
        await Collection.Find(Active(Filter.Gt(x => x.RefundDueQepik, 0))).SortBy(x => x.UpdatedAt).Limit(limit)
            .ToListAsync(cancellationToken).ConfigureAwait(false);

    /// <summary>Ödənilməmiş və ya ləğv olunmuş (pulu tam qaytarılmış) hədiyyə satış sayılmır.</summary>
    private static readonly GiftStatus[] NotSold = [GiftStatus.AwaitingPayment, GiftStatus.Cancelled];

    public async Task<IReadOnlyList<GiftSale>> ListSalesAtBusinessAsync(
        BusinessId businessId, DateTimeOffset from, DateTimeOffset to, int limit, CancellationToken cancellationToken)
    {
        // İndeks: (businessId, status), partial isDeleted = false.
        var filter = Active(Filter.And(
            Filter.Eq(x => x.BusinessId, businessId), Filter.Nin(x => x.Status, NotSold),
            Filter.Gte(x => x.CreatedAt, from), Filter.Lte(x => x.CreatedAt, to)));
        var rows = await Collection.Find(filter).SortByDescending(x => x.CreatedAt).Limit(limit)
            .Project(x => new { x.CreatedAt, x.AmountQepik }).ToListAsync(cancellationToken).ConfigureAwait(false);
        return [.. rows.Select(r => new GiftSale(r.CreatedAt, r.AmountQepik))];
    }

    public async Task<IReadOnlyDictionary<GiftId, GiftScope>> ScopesAsync(IReadOnlyCollection<GiftId> giftIds, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(giftIds);
        if (giftIds.Count == 0)
        {
            return new Dictionary<GiftId, GiftScope>();
        }

        var rows = await Collection.Find(Active(Filter.In(x => x.Id, giftIds)))
            .Project(x => new { x.Id, x.Scope }).ToListAsync(cancellationToken).ConfigureAwait(false);
        return rows.ToDictionary(r => r.Id, r => r.Scope);
    }

    private static readonly GiftStatus[] LiveStatuses = [GiftStatus.Delivered, GiftStatus.Opened, GiftStatus.PartiallyRedeemed];

    public async Task<IReadOnlyList<Gift>> ListDueForExpiryAsync(DateTimeOffset now, int limit, CancellationToken cancellationToken) =>
        await Collection.Find(Active(Filter.And(Filter.In(x => x.Status, [GiftStatus.Scheduled, .. LiveStatuses]), Filter.Lte(x => x.ExpiresAt, now))))
            .SortBy(x => x.ExpiresAt).Limit(limit).ToListAsync(cancellationToken).ConfigureAwait(false);

    public async Task<IReadOnlyList<Gift>> ListDueForReminderAsync(DateTimeOffset now, DateTimeOffset until, int limit, CancellationToken cancellationToken) =>
        await Collection.Find(Active(Filter.And(
                Filter.In(x => x.Status, LiveStatuses), Filter.Gt(x => x.ExpiresAt, now), Filter.Lte(x => x.ExpiresAt, until),
                Filter.Eq(x => x.ExpiryReminderSentAt, null))))
            .SortBy(x => x.ExpiresAt).Limit(limit).ToListAsync(cancellationToken).ConfigureAwait(false);

    public async Task<int> AddCorporateBatchAsync(IReadOnlyList<Gift> gifts, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(gifts);
        if (gifts.Count == 0)
        {
            return 0;
        }

        try
        {
            await Collection.InsertManyAsync(gifts, new InsertManyOptions { IsOrdered = false }, cancellationToken).ConfigureAwait(false);
            return gifts.Count;
        }
        catch (MongoBulkWriteException<Gift> ex) when (ex.WriteErrors.All(e => e.Category == ServerErrorCategory.DuplicateKey))
        {
            // Əvvəlki (yarıda kəsilmiş) cəhd bu alıcıları artıq yazıb.
            return gifts.Count - ex.WriteErrors.Count;
        }
    }

    public async Task<IReadOnlyList<Gift>> ListForCorporateOrderAsync(Guid corporateOrderId, CancellationToken cancellationToken) =>
        await Collection.Find(Active(Filter.Eq(x => x.CorporateOrderId, corporateOrderId))).ToListAsync(cancellationToken).ConfigureAwait(false);

    public async Task<IReadOnlyList<Gift>> ListReceivedAsync(Guid recipientUserId, int limit, CancellationToken cancellationToken)
    {
        var delivered = new[]
        {
            GiftStatus.Delivered, GiftStatus.Opened, GiftStatus.PartiallyRedeemed, GiftStatus.Redeemed, GiftStatus.Expired, GiftStatus.Refunded,
        };
        var filter = Active(Filter.And(Filter.Eq(x => x.RecipientUserId, recipientUserId), Filter.In(x => x.Status, delivered)));
        return await Collection.Find(filter).SortByDescending(x => x.DeliverAt).Limit(limit).ToListAsync(cancellationToken).ConfigureAwait(false);
    }
}

/// <summary><c>giftRedemptions</c>: yalnız əlavə və oxu (append-only).</summary>
public sealed class GiftRedemptionRepository(MongoContext context) : IGiftRedemptionRepository
{
    private readonly IMongoCollection<GiftRedemption> _collection = context.Collection<GiftRedemption>(GiftCollectionNames.GiftRedemptions);

    public Task AddAsync(GiftRedemption redemption, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(redemption);
        return context.Session is { } session
            ? _collection.InsertOneAsync(session, redemption, cancellationToken: cancellationToken)
            : _collection.InsertOneAsync(redemption, cancellationToken: cancellationToken);
    }

    public async Task<IReadOnlyList<GiftRedemption>> ListForGiftAsync(GiftId giftId, CancellationToken cancellationToken) =>
        await _collection.Find(Builders<GiftRedemption>.Filter.And(
                Builders<GiftRedemption>.Filter.Eq(x => x.IsDeleted, false), Builders<GiftRedemption>.Filter.Eq(x => x.GiftId, giftId)))
            .SortBy(x => x.CreatedAt).ToListAsync(cancellationToken).ConfigureAwait(false);

    public async Task<GiftRedemption?> GetAsync(GiftRedemptionId id, CancellationToken cancellationToken) =>
        await _collection.Find(Builders<GiftRedemption>.Filter.And(
                Builders<GiftRedemption>.Filter.Eq(x => x.IsDeleted, false), Builders<GiftRedemption>.Filter.Eq(x => x.Id, id)))
            .FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);

    public Task<bool> IsReversedAsync(GiftRedemptionId id, CancellationToken cancellationToken) =>
        _collection.Find(Builders<GiftRedemption>.Filter.And(
                Builders<GiftRedemption>.Filter.Eq(x => x.IsDeleted, false), Builders<GiftRedemption>.Filter.Eq(x => x.ReversesRedemptionId, id)))
            .Limit(1).AnyAsync(cancellationToken);

    public async Task<(IReadOnlyList<GiftRedemption> Items, long Total)> ListAtBusinessAsync(
        BusinessId businessId, DateTimeOffset from, DateTimeOffset to, int limit, CancellationToken cancellationToken)
    {
        // İndeks: (businessId, createdAt), partial isDeleted = false.
        var filter = Builders<GiftRedemption>.Filter.And(
            Builders<GiftRedemption>.Filter.Eq(x => x.IsDeleted, false),
            Builders<GiftRedemption>.Filter.Eq(x => x.BusinessId, businessId),
            Builders<GiftRedemption>.Filter.Gte(x => x.CreatedAt, from),
            Builders<GiftRedemption>.Filter.Lte(x => x.CreatedAt, to));
        var items = await _collection.Find(filter).SortByDescending(x => x.CreatedAt).Limit(limit).ToListAsync(cancellationToken).ConfigureAwait(false);
        var total = await _collection.CountDocumentsAsync(filter, cancellationToken: cancellationToken).ConfigureAwait(false);
        return (items, total);
    }

    public async Task<IReadOnlyList<GiftRedemptionValue>> ListValuesAtBusinessAsync(
        BusinessId businessId, DateTimeOffset from, DateTimeOffset to, int limit, CancellationToken cancellationToken)
    {
        // İndeks: (businessId, createdAt), partial isDeleted = false.
        var filter = Builders<GiftRedemption>.Filter.And(
            Builders<GiftRedemption>.Filter.Eq(x => x.IsDeleted, false),
            Builders<GiftRedemption>.Filter.Eq(x => x.BusinessId, businessId),
            Builders<GiftRedemption>.Filter.Gte(x => x.CreatedAt, from),
            Builders<GiftRedemption>.Filter.Lte(x => x.CreatedAt, to));
        var rows = await _collection.Find(filter).SortByDescending(x => x.CreatedAt).Limit(limit)
            .Project(x => new { x.CreatedAt, x.GiftId, x.ValueQepik, x.ReversesRedemptionId })
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        return [.. rows.Select(r => new GiftRedemptionValue(r.CreatedAt, r.GiftId, r.ValueQepik, r.ReversesRedemptionId is not null))];
    }
}

public static class GiftCollectionNames
{
    public const string Gifts = "gifts";
    public const string GiftRedemptions = "giftRedemptions";
}

/// <summary>Hədiyyə sahəsinin DI qeydiyyatı.</summary>
public static class GiftRegistration
{
    public static IServiceCollection AddGifts(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        services.AddOptions<GiftOptions>().Bind(configuration.GetSection(GiftOptions.SectionName));
        services.AddScoped<IGiftRepository, GiftRepository>();
        services.AddScoped<IGiftRedemptionRepository, GiftRedemptionRepository>();
        services.AddSingleton<IGiftLinkTokens, GiftLinkTokens>();
        services.AddScoped<GiftPricing>();
        services.AddScoped<GiftExpiryPools>();
        services.AddScoped<GiftFulfillment>();
        services.AddScoped<GiftPresenter>();
        services.AddScoped<GiftNotifications>();
        services.AddScoped<GiftTransactions>();
        services.AddScoped<GiftRedemptionService>();
        services.AddScoped<GiftRefunder>();
        services.AddScoped<Application.Features.Admin.Queries.SearchGifts.AdminGiftViews>();
        services.AddScoped<Application.Common.MongoTransaction>();
        return services;
    }
}
