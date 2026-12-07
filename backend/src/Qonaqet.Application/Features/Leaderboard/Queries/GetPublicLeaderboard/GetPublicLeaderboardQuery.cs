using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Features.Leaderboard.Common;
using Qonaqet.Application.Features.Leaderboard.Queries.GetLeaderboard;
using Qonaqet.Domain.Leaderboard;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;
using Qonaqet.SharedKernel.Validation;

namespace Qonaqet.Application.Features.Leaderboard.Queries.GetPublicLeaderboard;

/// <summary>
/// <c>GET public/leaderboard/top?subjectType=&amp;periodType=&amp;periodKey=&amp;limit=</c> (anonim, 60 saniyə keş): landing-in reytinq teaser-i
/// (ilk 5) və <c>/reytinq</c> səhifəsi (ilk 100). App lövhəsi ilə eyni qaydalar — yalnız görünən ad və xal, opt-out/bloklanmış/aktiv olmayanlar
/// çıxarılır — amma "Sizin yeriniz" yoxdur.
/// </summary>
[PublicRequest]
public sealed record GetPublicLeaderboardQuery(ScoreSubjectType SubjectType, LeaderboardPeriodType PeriodType, string? PeriodKey, int? Limit)
    : IQuery<PublicLeaderboardDto>;

public sealed record PublicLeaderboardDto(
    ScoreSubjectType SubjectType, LeaderboardPeriodType PeriodType, string PeriodKey, IReadOnlyList<LeaderboardItemDto> Items);

public sealed class GetPublicLeaderboardValidator : Validator<GetPublicLeaderboardQuery>
{
    public GetPublicLeaderboardValidator()
    {
        Rule("periodKey", x => x.PeriodKey is null || LeaderboardPeriod.IsValidKey(x.PeriodType, x.PeriodKey), "period_key_invalid", "Dövr açarı düzgün deyil.");
        Rule("limit", x => x.Limit is null or (>= 1 and <= GetLeaderboardHandler.Shown), "limit_invalid", "Say 1–100 arasında olmalıdır.");
    }
}

public sealed class GetPublicLeaderboardHandler(LeaderboardReader reader, ILeaderboardSubjects subjects, ICache cache, IClock clock)
    : IQueryHandler<GetPublicLeaderboardQuery, PublicLeaderboardDto>
{
    public static readonly TimeSpan CacheDuration = TimeSpan.FromSeconds(60);

    public async Task<Result<PublicLeaderboardDto>> Handle(GetPublicLeaderboardQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var periodKey = request.PeriodKey ?? LeaderboardPeriod.Current(request.PeriodType, clock.UtcNow).Key;
        var limit = request.Limit ?? GetLeaderboardHandler.Shown;
        var key = $"public:leaderboard:v1:{request.SubjectType}:{request.PeriodType}:{periodKey}:{limit}";
        return await cache.GetOrSetAsync(key, CacheDuration, async ct =>
        {
            var board = new LeaderboardBoard(request.SubjectType, request.PeriodType, periodKey);
            var snapshot = await reader.ReadAsync(board, GetLeaderboardHandler.Window, null, ct).ConfigureAwait(false);
            var visible = await subjects.VisibleAsync(request.SubjectType, [.. snapshot.Top.Select(s => s.SubjectId)], ct).ConfigureAwait(false);
            var items = new List<LeaderboardItemDto>(limit);
            foreach (var score in snapshot.Top)
            {
                if (items.Count == limit)
                {
                    break;
                }

                if (visible.TryGetValue(score.SubjectId, out var subject))
                {
                    items.Add(new LeaderboardItemDto(items.Count + 1, subject.DisplayName, score.Points, subject.Slug));
                }
            }

            return new PublicLeaderboardDto(request.SubjectType, request.PeriodType, periodKey, items);
        }, cancellationToken).ConfigureAwait(false);
    }
}
