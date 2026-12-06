using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Features.Leaderboard.Queries.GetLeaderboard;
using Qonaqet.Domain.Leaderboard;

namespace Qonaqet.Application.Features.Leaderboard.Common;

/// <summary>Bir subyektin lövhədəki görünən yeri (gizlənənlər çıxılır, <see cref="GetLeaderboardHandler"/> ilə eyni qayda).</summary>
public sealed record LeaderboardPlace(int Rank, int Points);

public sealed class LeaderboardPosition(LeaderboardReader reader, ILeaderboardSubjects subjects)
{
    /// <summary>Lövhədə xalı yoxdursa <c>null</c>.</summary>
    public async Task<LeaderboardPlace?> OfAsync(LeaderboardBoard board, Guid subjectId, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(board);
        var snapshot = await reader.ReadAsync(board, GetLeaderboardHandler.Window, subjectId, cancellationToken).ConfigureAwait(false);
        if (snapshot is not { Rank: { } rawRank, Points: { } points })
        {
            return null;
        }

        var visible = await subjects.VisibleAsync(board.SubjectType, [.. snapshot.Top.Select(s => s.SubjectId)], cancellationToken).ConfigureAwait(false);
        var rank = 0;
        foreach (var score in snapshot.Top)
        {
            var isVisible = visible.ContainsKey(score.SubjectId);
            if (isVisible)
            {
                rank++;
            }

            if (score.SubjectId == subjectId)
            {
                return new LeaderboardPlace(isVisible ? rank : rank + 1, points);
            }
        }

        return new LeaderboardPlace(rawRank, points); // pəncərədən kənarda: xam yer
    }
}
