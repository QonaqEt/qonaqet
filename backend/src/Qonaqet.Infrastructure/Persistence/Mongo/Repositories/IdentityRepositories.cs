using System.Text.RegularExpressions;
using MongoDB.Driver;
using Qonaqet.Application.Common;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Domain.Users;
using Qonaqet.SharedKernel;

namespace Qonaqet.Infrastructure.Persistence.Mongo.Repositories;

public sealed class UserRepository(MongoContext context, IAggregateTracker tracker, IOutbox outbox, IClock clock)
    : SoftDeleteRepository<User, UserId>(context, tracker, outbox, clock, CollectionNames.Users), IUserRepository
{
    public async Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken)
    {
        var found = await FindAsync(Filter.Eq(x => x.Email, EmailAddress.Normalize(email)), cancellationToken).ConfigureAwait(false);
        return found.Count == 0 ? null : found[0];
    }

    public async Task<PagedResult<User>> ListForAdminAsync(string? search, bool includeDeleted, PageRequest page, CancellationToken cancellationToken)
    {
        var filter = Filter.Empty;
        var term = search?.Trim();
        if (!string.IsNullOrEmpty(term))
        {
            filter = Guid.TryParse(term, out var id)
                ? ById(UserId.From(id))
                : Filter.Regex(x => x.Email, new MongoDB.Bson.BsonRegularExpression("^" + Regex.Escape(EmailAddress.Normalize(term))));
        }

        if (!includeDeleted)
        {
            filter = Active(filter);
        }

        var find = Context.Session is { } session ? Collection.Find(session, filter) : Collection.Find(filter);
        var total = await find.CountDocumentsAsync(cancellationToken).ConfigureAwait(false);
        var items = await find.SortByDescending(x => x.CreatedAt).Skip(page.Skip).Limit(page.PageSize).ToListAsync(cancellationToken).ConfigureAwait(false);
        return new PagedResult<User>(items, total);
    }

    public async Task<User?> GetIncludingDeletedAsync(UserId id, CancellationToken cancellationToken)
    {
        var find = Context.Session is { } session ? Collection.Find(session, ById(id)) : Collection.Find(ById(id));
        return await find.FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);
    }

    public async Task RemoveFcmTokensAsync(UserId userId, IReadOnlyCollection<string> tokens, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(tokens);
        if (tokens.Count == 0)
        {
            return;
        }

        var update = Builders<User>.Update.PullAll("fcmTokens", tokens);
        var filter = Active(ById(userId));
        _ = Context.Session is { } session
            ? await Collection.UpdateOneAsync(session, filter, update, cancellationToken: cancellationToken).ConfigureAwait(false)
            : await Collection.UpdateOneAsync(filter, update, cancellationToken: cancellationToken).ConfigureAwait(false);
    }
}

public sealed class OtpCodeRepository(MongoContext context, IAggregateTracker tracker, IOutbox outbox, IClock clock)
    : SoftDeleteRepository<OtpCode, OtpCodeId>(context, tracker, outbox, clock, CollectionNames.OtpCodes), IOtpCodeRepository
{
    public Task<long> CountIssuedSinceAsync(string email, DateTimeOffset since, CancellationToken cancellationToken)
    {
        var filter = Active(Filter.And(Filter.Eq(x => x.Email, email), Filter.Gte(x => x.CreatedAt, since)));
        return Context.Session is { } session
            ? Collection.CountDocumentsAsync(session, filter, cancellationToken: cancellationToken)
            : Collection.CountDocumentsAsync(filter, cancellationToken: cancellationToken);
    }

    public async Task<OtpCode?> ConsumeAttemptAsync(string email, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var usable = Active(Filter.And(
            Filter.Eq(x => x.Email, email),
            Filter.Eq(x => x.UsedAt, null),
            Filter.Gt(x => x.ExpiresAt, now),
            Filter.Lt(x => x.Attempts, OtpPolicy.MaxAttempts)));
        var options = new FindOneAndUpdateOptions<OtpCode>
        {
            Sort = Builders<OtpCode>.Sort.Descending(x => x.CreatedAt),
            ReturnDocument = ReturnDocument.After,
        };

        // Qəsdən sessiyasız: cəhd sayğacı əmrin tranzaksiyası rollback olsa da qalmalıdır.
        return await Collection.FindOneAndUpdateAsync(usable, Builders<OtpCode>.Update.Inc(x => x.Attempts, 1), options, cancellationToken)
            .ConfigureAwait(false);
    }

    public async Task<bool> TryMarkUsedAsync(OtpCodeId id, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var filter = Active(Filter.And(ById(id), Filter.Eq(x => x.UsedAt, null)));
        var update = Builders<OtpCode>.Update.Set(x => x.UsedAt, now).Set(x => x.UpdatedAt, now);
        var result = Context.Session is { } session
            ? await Collection.UpdateOneAsync(session, filter, update, cancellationToken: cancellationToken).ConfigureAwait(false)
            : await Collection.UpdateOneAsync(filter, update, cancellationToken: cancellationToken).ConfigureAwait(false);
        return result.ModifiedCount == 1;
    }
}

public sealed class RefreshTokenRepository(MongoContext context, IAggregateTracker tracker, IOutbox outbox, IClock clock)
    : SoftDeleteRepository<RefreshToken, RefreshTokenId>(context, tracker, outbox, clock, CollectionNames.RefreshTokens), IRefreshTokenRepository
{
    public async Task<RefreshToken?> FindByHashAsync(string tokenHash, CancellationToken cancellationToken)
    {
        var found = await FindAsync(Filter.Eq(x => x.TokenHash, tokenHash), cancellationToken).ConfigureAwait(false);
        return found.Count == 0 ? null : found[0];
    }

    public async Task<bool> TryRevokeAsync(
        RefreshTokenId id, DateTimeOffset now, RefreshTokenRevokeReason reason, RefreshTokenId? replacedBy, CancellationToken cancellationToken)
    {
        var result = await UpdateAsync(Active(Filter.And(ById(id), NotRevoked)), Revoke(now, reason).Set(x => x.ReplacedById, replacedBy), many: false, cancellationToken)
            .ConfigureAwait(false);
        return result == 1;
    }

    public Task<long> RevokeAllForUserAsync(UserId userId, DateTimeOffset now, RefreshTokenRevokeReason reason, CancellationToken cancellationToken) =>
        UpdateAsync(Active(Filter.And(Filter.Eq(x => x.UserId, userId), NotRevoked)), Revoke(now, reason), many: true, cancellationToken);

    private static FilterDefinition<RefreshToken> NotRevoked => Filter.Eq(x => x.RevokedAt, null);

    private static UpdateDefinition<RefreshToken> Revoke(DateTimeOffset now, RefreshTokenRevokeReason reason) =>
        Builders<RefreshToken>.Update.Set(x => x.RevokedAt, now).Set(x => x.RevokeReason, reason).Set(x => x.UpdatedAt, now);

    private async Task<long> UpdateAsync(FilterDefinition<RefreshToken> filter, UpdateDefinition<RefreshToken> update, bool many, CancellationToken cancellationToken)
    {
        var session = Context.Session;
        UpdateResult result = (many, session) switch
        {
            (true, { } s) => await Collection.UpdateManyAsync(s, filter, update, cancellationToken: cancellationToken).ConfigureAwait(false),
            (true, null) => await Collection.UpdateManyAsync(filter, update, cancellationToken: cancellationToken).ConfigureAwait(false),
            (false, { } s) => await Collection.UpdateOneAsync(s, filter, update, cancellationToken: cancellationToken).ConfigureAwait(false),
            (false, null) => await Collection.UpdateOneAsync(filter, update, cancellationToken: cancellationToken).ConfigureAwait(false),
        };
        return result.ModifiedCount;
    }
}

/// <summary>Hesab vəziyyətini yalnız lazım olan sahə ilə oxuyur (hər <c>[RequiresActiveAccount]</c> sorğusunda).</summary>
public sealed class AccountStatusReader(MongoContext context) : IAccountStatusReader
{
    public async Task<AccountStatus> GetAsync(Guid userId, CancellationToken cancellationToken)
    {
        var collection = context.Collection<User>(CollectionNames.Users);
        var filter = SoftDeleteRepository<User, UserId>.Active(Builders<User>.Filter.Eq(x => x.Id, UserId.From(userId)));
        var find = context.Session is { } session ? collection.Find(session, filter) : collection.Find(filter);
        var blocked = await find.Project(x => (bool?)x.IsBlocked).FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);
        return blocked switch
        {
            null => AccountStatus.Missing,
            true => AccountStatus.Blocked,
            false => AccountStatus.Active,
        };
    }
}

/// <summary>Mongo kolleksiya adları (<c>CLAUDE.md</c> → "Collections").</summary>
public static class CollectionNames
{
    public const string Users = "users";
    public const string OtpCodes = "otpCodes";
    public const string RefreshTokens = "refreshTokens";
}
