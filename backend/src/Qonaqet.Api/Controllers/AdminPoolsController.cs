using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Qonaqet.Application.Features.Admin.Commands.DepositPool;
using Qonaqet.Application.Features.Admin.Queries.ListPools;
using Qonaqet.Domain.Social;
using Qonaqet.Infrastructure.Web;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Api.Controllers;

/// <summary>Admin: hovuzlar (balans, rezerv, ledger ilə fərq) və bank köçürməsi ilə əl ilə depozit.</summary>
[ApiController]
[Route("api/v1/admin/pools")]
public sealed class AdminPoolsController(ISender sender) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<AdminPoolDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> List(CancellationToken cancellationToken) =>
        (await sender.Send(new ListPoolsForAdminQuery(), cancellationToken)).ToActionResult();

    /// <summary>Bank köçürməsi ilə gələn ianə (<c>Idempotency-Key</c> məcburidir). Geri qaytarılmır.</summary>
    [HttpPost("{id:guid}/deposits")]
    [ProducesResponseType<PoolDepositDto>(StatusCodes.Status201Created)]
    public async Task<IActionResult> Deposit(Guid id, PoolDepositRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var result = await sender.Send(
            new DepositPoolCommand(PoolId.From(id), request.AmountQepik, request.BankReference ?? string.Empty, request.CorporateId,
                request.DonorDisplay ?? DonorDisplay.Anonymous, request.DonorName),
            cancellationToken);
        return result.IsSuccess ? StatusCode(StatusCodes.Status201Created, result.Value) : result.ToActionResult();
    }

    public sealed record PoolDepositRequest(long AmountQepik, string? BankReference, Guid? CorporateId, DonorDisplay? DonorDisplay, string? DonorName);
}
