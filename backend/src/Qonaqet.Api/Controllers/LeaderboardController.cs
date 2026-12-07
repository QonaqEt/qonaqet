using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Http;
using Qonaqet.Application.Features.Leaderboard.Queries.GetLeaderboard;
using Qonaqet.Application.Features.Leaderboard.Queries.GetPublicLeaderboard;
using Qonaqet.Domain.Leaderboard;
using Qonaqet.Infrastructure.Web;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Api.Controllers;

/// <summary>Reytinq lövhələri (app). Landing-in anonim top-u ayrıca <c>public/leaderboard/top</c>-dur.</summary>
[ApiController]
[Route("api/v1/leaderboard")]
public sealed class LeaderboardController(ISender sender) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<LeaderboardDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(
        [FromQuery] ScoreSubjectType subjectType, [FromQuery] LeaderboardPeriodType periodType, [FromQuery] string? periodKey, CancellationToken cancellationToken) =>
        (await sender.Send(new GetLeaderboardQuery(subjectType, periodType, periodKey), cancellationToken)).ToActionResult();
}

/// <summary>Landing: anonim, keşli reytinq (teaser və <c>/reytinq</c>).</summary>
[ApiController]
[Route("api/v1/public/leaderboard")]
public sealed class PublicLeaderboardController(ISender sender) : ControllerBase
{
    [HttpGet("top")]
    [ProducesResponseType<PublicLeaderboardDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Top(
        [FromQuery] ScoreSubjectType subjectType, [FromQuery] LeaderboardPeriodType periodType, [FromQuery] string? periodKey, [FromQuery] int? limit,
        CancellationToken cancellationToken) =>
        (await sender.Send(new GetPublicLeaderboardQuery(subjectType, periodType, periodKey, limit), cancellationToken)).ToActionResult();
}
