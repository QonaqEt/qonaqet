using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Qonaqet.Application.Common;
using Qonaqet.Application.Features.Admin.Commands.RecordPayout;
using Qonaqet.Application.Features.Admin.Queries.GetReconciliation;
using Qonaqet.Application.Features.Admin.Queries.ListPayouts;
using Qonaqet.Application.Features.Ledger.Common;
using Qonaqet.Domain.Businesses;
using Qonaqet.Infrastructure.Web;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Api.Controllers;

/// <summary>Admin: payout-lar (əl ilə bank köçürmələri) və gecəlik ledger uzlaşdırmasının hesabatı.</summary>
[ApiController]
[Route("api/v1/admin")]
public sealed class AdminLedgerController(ISender sender) : ControllerBase
{
    [HttpPost("payouts")]
    [ProducesResponseType<PayoutCreatedResponse>(StatusCodes.Status201Created)]
    public async Task<IActionResult> RecordPayout(RecordPayoutRequest request, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new RecordPayoutCommand(BusinessId.From(request.BusinessId), request.AmountQepik, request.BankReference), cancellationToken);
        return result.IsSuccess ? StatusCode(StatusCodes.Status201Created, new PayoutCreatedResponse(result.Value)) : result.ToActionResult();
    }

    [HttpGet("payouts")]
    [ProducesResponseType<PagedResult<PayoutDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ListPayouts([FromQuery] Guid? businessId, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken) =>
        (await sender.Send(new ListPayoutsQuery(businessId, page, pageSize), cancellationToken)).ToActionResult();

    [HttpGet("ledger/reconciliation")]
    [ProducesResponseType<ReconciliationReportDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Reconciliation(CancellationToken cancellationToken) =>
        (await sender.Send(new GetReconciliationQuery(), cancellationToken)).ToActionResult();

    public sealed record RecordPayoutRequest(Guid BusinessId, long AmountQepik, string BankReference);

    public sealed record PayoutCreatedResponse(Guid PayoutId);
}
