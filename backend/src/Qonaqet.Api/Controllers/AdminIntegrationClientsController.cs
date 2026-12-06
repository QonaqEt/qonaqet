using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Qonaqet.Application.Features.Admin.Queries.ListPartnerBalances;
using Qonaqet.Application.Features.Integration.Common;
using Qonaqet.Application.Features.Integration.Commands.AdminIntegrationClients;
using Qonaqet.Application.Features.Integration.Commands.PartnerTopUp;
using Qonaqet.Domain.Integration;
using Qonaqet.Infrastructure.Web;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Api.Controllers;

/// <summary>Admin: Partner API client-ləri — yarat (secret bir dəfə), secret rotasiyası, ləğv (soft delete), siyahı.</summary>
[ApiController]
[Route("api/v1/admin/integration-clients")]
public sealed class AdminIntegrationClientsController(ISender sender) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<IntegrationClientDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> List(
        [FromQuery] IntegrationOwnerType? ownerType, [FromQuery] Guid? ownerId, [FromQuery] bool? includeDeleted, CancellationToken cancellationToken) =>
        (await sender.Send(new ListIntegrationClientsQuery(ownerType, ownerId, includeDeleted ?? false), cancellationToken)).ToActionResult();

    /// <summary>Issuer partnyorların prepaid balansları (ledger).</summary>
    [HttpGet("balances")]
    [ProducesResponseType<IReadOnlyList<PartnerBalanceDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Balances(CancellationToken cancellationToken) =>
        (await sender.Send(new ListPartnerBalancesQuery(), cancellationToken)).ToActionResult();

    [HttpPost]
    [ProducesResponseType<IntegrationClientSecretDto>(StatusCodes.Status201Created)]
    public async Task<IActionResult> Create(ClientRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var result = await sender.Send(
            new CreateIntegrationClientCommand(
                request.Name ?? string.Empty, request.OwnerType, request.OwnerId, request.BusinessIds ?? [], request.Scopes ?? [], request.IsSandbox,
                request.RateLimitPerMinute ?? IntegrationClient.DefaultRateLimit),
            cancellationToken);
        return result.IsSuccess ? StatusCode(StatusCodes.Status201Created, result.Value) : result.ToActionResult();
    }

    [HttpPost("{clientId:guid}/rotate-secret")]
    [ProducesResponseType<IntegrationClientSecretDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> RotateSecret(Guid clientId, CancellationToken cancellationToken) =>
        (await sender.Send(new RotateIntegrationClientSecretCommand(IntegrationClientId.From(clientId)), cancellationToken)).ToActionResult();

    /// <summary>Ləğv = soft delete; client-in token-ləri dərhal işləməz olur.</summary>
    [HttpDelete("{clientId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Revoke(Guid clientId, CancellationToken cancellationToken) =>
        (await sender.Send(new RevokeIntegrationClientCommand(IntegrationClientId.From(clientId)), cancellationToken)).ToActionResult();

    /// <summary>Bank köçürməsinin təsdiqi: partnyor balansına <c>PartnerTopUp</c>. <c>Idempotency-Key</c> məcburidir.</summary>
    [HttpPost("{clientId:guid}/restore")]
    [ProducesResponseType<IntegrationClientSecretDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Restore(Guid clientId, CancellationToken cancellationToken) =>
        (await sender.Send(new RestoreIntegrationClientCommand(IntegrationClientId.From(clientId)), cancellationToken)).ToActionResult();

    [HttpPost("{clientId:guid}/top-ups")]
    [ProducesResponseType<PartnerTopUpConfirmedDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ConfirmTopUp(Guid clientId, TopUpRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        return (await sender.Send(
            new ConfirmPartnerTopUpCommand(IntegrationClientId.From(clientId), request.AmountQepik, request.BankReference ?? string.Empty), cancellationToken))
            .ToActionResult();
    }

    public sealed record TopUpRequest(long AmountQepik, string? BankReference);

    public sealed record ClientRequest(
        string? Name,
        IntegrationOwnerType OwnerType,
        Guid OwnerId,
        IReadOnlyList<Guid>? BusinessIds,
        IReadOnlyList<string>? Scopes,
        bool IsSandbox,
        int? RateLimitPerMinute);
}
