using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Qonaqet.Application.Features.Admin.Queries.ListPayments;
using Qonaqet.Application.Common;
using Qonaqet.Application.Features.Payments.Common;
using Qonaqet.Application.Features.Admin.Commands.RefundPayment;
using Qonaqet.Application.Features.Admin.Queries.GetAdminPayment;
using Qonaqet.Domain.Payments;
using Qonaqet.Infrastructure.Web;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Api.Controllers;

/// <summary>Admin: ödənişlər və refundlar (<c>Idempotency-Key</c> refundda məcburidir).</summary>
[ApiController]
[Route("api/v1/admin/payments")]
public sealed class AdminPaymentsController(ISender sender) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<PagedResult<AdminPaymentRowDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> List(
        [FromQuery] PaymentStatus? status, [FromQuery] PaymentPurpose? purpose, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken) =>
        (await sender.Send(new ListPaymentsForAdminQuery(status, purpose, page, pageSize), cancellationToken)).ToActionResult();

    [HttpGet("refunds")]
    [ProducesResponseType<PagedResult<AdminRefundRowDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Refunds([FromQuery] RefundStatus? status, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken) =>
        (await sender.Send(new ListRefundsForAdminQuery(status, page, pageSize), cancellationToken)).ToActionResult();

    [HttpGet("{id:guid}")]
    [ProducesResponseType<AdminPaymentDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken) =>
        (await sender.Send(new GetAdminPaymentQuery(PaymentId.From(id)), cancellationToken)).ToActionResult();

    [HttpPost("{id:guid}/refunds")]
    [ProducesResponseType<RefundCreatedResponse>(StatusCodes.Status201Created)]
    public async Task<IActionResult> Refund(Guid id, RefundRequest request, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new RefundPaymentCommand(PaymentId.From(id), request.AmountQepik, request.Reason), cancellationToken);
        return result.IsSuccess ? StatusCode(StatusCodes.Status201Created, new RefundCreatedResponse(result.Value)) : result.ToActionResult();
    }

    public sealed record RefundRequest(long? AmountQepik, string Reason);

    public sealed record RefundCreatedResponse(Guid RefundId);
}
