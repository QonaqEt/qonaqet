using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Common;
using Qonaqet.Application.Features.Integration.Commands.OwnerIntegrationClients;
using Qonaqet.Application.Features.Integration.Commands.PartnerWebhooks;
using Qonaqet.Application.Features.Integration.Common;
using Qonaqet.Domain.Integration;
using Qonaqet.Infrastructure.Web;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Api.Controllers;

/// <summary>
/// Biznes portalı → İnteqrasiyalar (E13-T11, E17-T08): sahibin öz kassa/POS client-ləri, onların webhook abunələri, çatdırılma jurnalı və
/// partner API sorğu jurnalı. İcazə yoxlaması handler-dədir; başqasının client-i <c>404</c> alır.
/// </summary>
[ApiController]
[Route("api/v1/business/integrations/clients")]
public sealed class BusinessIntegrationClientsController(ISender sender) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<IntegrationClientDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> List(CancellationToken cancellationToken) =>
        (await sender.Send(new ListOwnerIntegrationClientsQuery(), cancellationToken)).ToActionResult();

    /// <summary>Client yaradılır; <c>clientSecret</c> yalnız bu cavabda.</summary>
    [HttpPost]
    [ProducesResponseType<IntegrationClientSecretDto>(StatusCodes.Status201Created)]
    public async Task<IActionResult> Create(OwnerClientRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var result = await sender.Send(
            new CreateOwnerIntegrationClientCommand(request.Name ?? string.Empty, request.BusinessIds ?? [], request.Scopes ?? [], request.IsSandbox),
            cancellationToken);
        return result.IsSuccess ? StatusCode(StatusCodes.Status201Created, result.Value) : result.ToActionResult();
    }

    [HttpPost("{clientId:guid}/rotate-secret")]
    [ProducesResponseType<IntegrationClientSecretDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Rotate(Guid clientId, CancellationToken cancellationToken) =>
        (await sender.Send(new RotateOwnerIntegrationClientSecretCommand(IntegrationClientId.From(clientId)), cancellationToken)).ToActionResult();

    /// <summary>Ləğv = soft delete.</summary>
    [HttpDelete("{clientId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Revoke(Guid clientId, CancellationToken cancellationToken) =>
        (await sender.Send(new RevokeOwnerIntegrationClientCommand(IntegrationClientId.From(clientId)), cancellationToken)).ToActionResult();

    [HttpGet("{clientId:guid}/webhooks")]
    [ProducesResponseType<IReadOnlyList<WebhookSubscriptionDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ListWebhooks(Guid clientId, CancellationToken cancellationToken) =>
        (await sender.Send(new ListOwnerWebhookSubscriptionsQuery(IntegrationClientId.From(clientId)), cancellationToken)).ToActionResult();

    /// <summary>Abunə; imza secret-i (<c>whsec_…</c>) yalnız bu cavabda.</summary>
    [HttpPost("{clientId:guid}/webhooks")]
    [ProducesResponseType<WebhookSubscriptionCreatedDto>(StatusCodes.Status201Created)]
    public async Task<IActionResult> CreateWebhook(Guid clientId, OwnerWebhookRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var result = await sender.Send(
            new CreateOwnerWebhookSubscriptionCommand(IntegrationClientId.From(clientId), request.Url ?? string.Empty, request.EventTypes ?? []),
            cancellationToken);
        return result.IsSuccess ? StatusCode(StatusCodes.Status201Created, result.Value) : result.ToActionResult();
    }

    /// <summary>Soft delete.</summary>
    [HttpDelete("{clientId:guid}/webhooks/{subscriptionId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> DeleteWebhook(Guid clientId, Guid subscriptionId, CancellationToken cancellationToken) =>
        (await sender.Send(
            new DeleteOwnerWebhookSubscriptionCommand(IntegrationClientId.From(clientId), WebhookSubscriptionId.From(subscriptionId)),
            cancellationToken)).ToActionResult();

    [HttpGet("{clientId:guid}/webhooks/deliveries")]
    [ProducesResponseType<PagedResult<WebhookDeliveryDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Deliveries(Guid clientId, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken) =>
        (await sender.Send(new ListOwnerWebhookDeliveriesQuery(IntegrationClientId.From(clientId), PageRequest.Of(page, pageSize)), cancellationToken))
        .ToActionResult();

    [HttpPost("{clientId:guid}/webhooks/deliveries/{deliveryId:guid}/redeliver")]
    [ProducesResponseType<WebhookDeliveryDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Redeliver(Guid clientId, Guid deliveryId, CancellationToken cancellationToken) =>
        (await sender.Send(new RedeliverOwnerWebhookCommand(IntegrationClientId.From(clientId), deliveryId), cancellationToken)).ToActionResult();

    /// <summary>Partner API sorğu jurnalı: metod, marşrut şablonu, status (body və token yoxdur).</summary>
    [HttpGet("{clientId:guid}/requests")]
    [ProducesResponseType<PagedResult<PartnerRequestLogItem>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Requests(Guid clientId, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken) =>
        (await sender.Send(new ListOwnerClientRequestsQuery(IntegrationClientId.From(clientId), PageRequest.Of(page, pageSize)), cancellationToken))
        .ToActionResult();

    public sealed record OwnerClientRequest(string? Name, IReadOnlyList<Guid>? BusinessIds, IReadOnlyList<string>? Scopes, bool IsSandbox);

    public sealed record OwnerWebhookRequest(string? Url, IReadOnlyList<string>? EventTypes);
}
