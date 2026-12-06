using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Qonaqet.Application.Common;
using Qonaqet.Application.Features.Admin.Queries.ListCorporateOrders;
using Qonaqet.Application.Features.Corporate.Commands.AdminCorporates;
using Qonaqet.Application.Features.Corporate.Commands.CorporatePayments;
using Qonaqet.Application.Features.Corporate.Common;
using Qonaqet.Domain.Corporate;
using Qonaqet.Infrastructure.Web;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Api.Controllers;

/// <summary>Admin: şirkətlər, şirkət istifadəçiləri və bank köçürməsinin təsdiqi.</summary>
[ApiController]
[Route("api/v1/admin")]
public sealed class AdminCorporatesController(ISender sender) : ControllerBase
{
    [HttpGet("corporates")]
    [ProducesResponseType<IReadOnlyList<CorporateDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> List(CancellationToken cancellationToken) =>
        (await sender.Send(new ListCorporatesQuery(), cancellationToken)).ToActionResult();

    [HttpPost("corporates")]
    [ProducesResponseType<CorporateDto>(StatusCodes.Status201Created)]
    public async Task<IActionResult> Create(CorporateRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var result = await sender.Send(new CreateCorporateCommand(request.ToDetails()), cancellationToken);
        return result.IsSuccess ? StatusCode(StatusCodes.Status201Created, result.Value) : result.ToActionResult();
    }

    [HttpPut("corporates/{corporateId:guid}")]
    [ProducesResponseType<CorporateDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Update(Guid corporateId, CorporateRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        return (await sender.Send(new UpdateCorporateCommand(CorporateId.From(corporateId), request.ToDetails()), cancellationToken)).ToActionResult();
    }

    /// <summary>Mövcud istifadəçini şirkətə bağlayır (<c>CorporateUser</c> rolu).</summary>
    [HttpPost("corporates/{corporateId:guid}/users")]
    [ProducesResponseType<CorporateUserDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> AssignUser(Guid corporateId, AssignUserRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        return (await sender.Send(new AssignCorporateUserCommand(CorporateId.From(corporateId), request.Email ?? string.Empty), cancellationToken))
            .ToActionResult();
    }

    /// <summary>Bütün şirkətlərin sifarişləri; <c>status=AwaitingPayment</c> bank köçürməsini gözləyənlərdir.</summary>
    [HttpGet("corporate-orders")]
    [ProducesResponseType<PagedResult<AdminCorporateOrderDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ListOrders(
        [FromQuery] CorporateOrderStatus? status, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken) =>
        (await sender.Send(new ListCorporateOrdersForAdminQuery(status, page, pageSize), cancellationToken)).ToActionResult();

    [HttpGet("corporate-orders/{orderId:guid}")]
    [ProducesResponseType<AdminCorporateOrderDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOrder(Guid orderId, CancellationToken cancellationToken) =>
        (await sender.Send(new GetCorporateOrderForAdminQuery(CorporateGiftOrderId.From(orderId)), cancellationToken)).ToActionResult();

    /// <summary>Bank köçürməsinin təsdiqi (bank referansı ilə) → sifariş ödənilir, hədiyyələr yaradılır.</summary>
    [HttpPost("corporate-orders/{orderId:guid}/confirm-bank-transfer")]
    [ProducesResponseType<CorporateOrderDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ConfirmBankTransfer(Guid orderId, BankTransferRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        return (await sender.Send(new ConfirmCorporateBankTransferCommand(CorporateGiftOrderId.From(orderId), request.BankReference ?? string.Empty), cancellationToken))
            .ToActionResult();
    }

    public sealed record CorporateRequest(string? Name, string? Voen, Guid? LogoFileId, string? BrandColor, string? ContactEmail)
    {
        public CorporateDetails ToDetails() => new(Name ?? string.Empty, Voen ?? string.Empty, LogoFileId, BrandColor, ContactEmail ?? string.Empty);
    }

    public sealed record AssignUserRequest(string? Email);

    public sealed record BankTransferRequest(string? BankReference);
}
