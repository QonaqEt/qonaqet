using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Qonaqet.Application.Common;
using Qonaqet.Application.Features.Admin.Commands.GiftSupport;
using Qonaqet.Application.Features.Admin.Queries.SearchGifts;
using Qonaqet.Domain.Gifts;
using Qonaqet.Infrastructure.Web;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Api.Controllers;

/// <summary>Admin: hədiyyə dəstəyi — axtarış (ID və ya email), emailin yenidən göndərilməsi, refund. Rol tələbi əmrlərin özündədir.</summary>
[ApiController]
[Route("api/v1/admin/gifts")]
public sealed class AdminGiftsController(ISender sender) : ControllerBase
{
    /// <summary><c>query</c>: hədiyyə ID-si və ya email (alıcı və ya göndərən); boşdursa son hədiyyələr.</summary>
    [HttpGet]
    [ProducesResponseType<PagedResult<AdminGiftDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Search(
        [FromQuery] string? query, [FromQuery] bool includeDeleted, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken) =>
        (await sender.Send(new SearchGiftsQuery(query, includeDeleted, page, pageSize), cancellationToken)).ToActionResult();

    [HttpGet("{id:guid}")]
    [ProducesResponseType<AdminGiftDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken) =>
        (await sender.Send(new GetGiftForAdminQuery(GiftId.From(id)), cancellationToken)).ToActionResult();

    /// <summary>Yeni link yaradılır və alıcıya email göndərilir; köhnə link işləmir.</summary>
    [HttpPost("{id:guid}/resend-email")]
    [ProducesResponseType<AdminGiftDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ResendEmail(Guid id, CancellationToken cancellationToken) =>
        (await sender.Send(new ResendGiftEmailCommand(GiftId.From(id)), cancellationToken)).ToActionResult();

    /// <summary>İstifadə olunmamış qalığın refundu (<c>Idempotency-Key</c> məcburidir).</summary>
    [HttpPost("{id:guid}/refund")]
    [ProducesResponseType<AdminGiftDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Refund(Guid id, RefundGiftRequest request, CancellationToken cancellationToken) =>
        (await sender.Send(new RefundGiftCommand(GiftId.From(id), request?.Reason ?? string.Empty), cancellationToken)).ToActionResult();

    public sealed record RefundGiftRequest(string Reason);
}
