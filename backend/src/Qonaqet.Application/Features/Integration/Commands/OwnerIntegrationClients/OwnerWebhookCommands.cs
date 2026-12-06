using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Common;
using Qonaqet.Application.Common.Errors;
using Qonaqet.Application.Features.Businesses.Common;
using Qonaqet.Application.Features.Integration.Commands.PartnerWebhooks;
using Qonaqet.Application.Features.Integration.Common;
using Qonaqet.Domain.Integration;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;
using Qonaqet.SharedKernel.Validation;

namespace Qonaqet.Application.Features.Integration.Commands.OwnerIntegrationClients;

/// <summary>
/// Biznes portalı → İnteqrasiyalar (E17-T08): sahib öz client-inin webhook abunələrini, çatdırılma jurnalını və sorğu jurnalını idarə edir.
/// Qaydalar partnyor API-si ilə eynidir (<see cref="WebhookOperations"/>); başqasının client-i <c>integration_client_not_found</c> alır.
/// </summary>
[RequiresActiveAccount]
public sealed record ListOwnerWebhookSubscriptionsQuery(IntegrationClientId ClientId) : IQuery<IReadOnlyList<WebhookSubscriptionDto>>;

/// <summary>Abunə; imza secret-i (<c>whsec_…</c>) cavabda bir dəfə. Client-in <c>webhooks</c> scope-u olmalıdır.</summary>
[RequiresActiveAccount]
public sealed record CreateOwnerWebhookSubscriptionCommand(IntegrationClientId ClientId, string Url, IReadOnlyList<string> EventTypes)
    : ICommand<WebhookSubscriptionCreatedDto>, IPostgresCommand;

/// <summary>Abunə soft delete olunur.</summary>
[RequiresActiveAccount]
public sealed record DeleteOwnerWebhookSubscriptionCommand(IntegrationClientId ClientId, WebhookSubscriptionId SubscriptionId) : ICommand, IPostgresCommand;

[RequiresActiveAccount]
public sealed record ListOwnerWebhookDeliveriesQuery(IntegrationClientId ClientId, PageRequest Page) : IQuery<PagedResult<WebhookDeliveryDto>>;

[RequiresActiveAccount]
public sealed record RedeliverOwnerWebhookCommand(IntegrationClientId ClientId, Guid DeliveryId) : ICommand<WebhookDeliveryDto>, INonTransactionalCommand;

/// <summary>Client-in partner API çağırışları (sorğu jurnalı).</summary>
[RequiresActiveAccount]
public sealed record ListOwnerClientRequestsQuery(IntegrationClientId ClientId, PageRequest Page) : IQuery<PagedResult<PartnerRequestLogItem>>;

public sealed class CreateOwnerWebhookSubscriptionValidator : Validator<CreateOwnerWebhookSubscriptionCommand>
{
    public CreateOwnerWebhookSubscriptionValidator()
    {
        Rule("url", x => Uri.TryCreate(x.Url, UriKind.Absolute, out _), IntegrationErrors.WebhookUrlInvalid.Code, IntegrationErrors.WebhookUrlInvalid.Message);
        Rule(
            "eventTypes",
            x => x.EventTypes is { Count: > 0 } && x.EventTypes.All(WebhookEventTypes.IsKnown),
            "webhook_event_types_invalid",
            "Ən azı bir məlum hadisə növü seçin.");
    }
}

public sealed class ListOwnerWebhookSubscriptionsHandler(IIntegrationClientRepository clients, BusinessAccess access, IWebhookRepository webhooks)
    : IQueryHandler<ListOwnerWebhookSubscriptionsQuery, IReadOnlyList<WebhookSubscriptionDto>>
{
    public async Task<Result<IReadOnlyList<WebhookSubscriptionDto>>> Handle(ListOwnerWebhookSubscriptionsQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var client = await OwnerIntegrationClients.RequireOwnedAsync(clients, access, request.ClientId, cancellationToken).ConfigureAwait(false);
        if (client.IsFailure)
        {
            return client.Error;
        }

        return Result<IReadOnlyList<WebhookSubscriptionDto>>.Success(await WebhookOperations.ListAsync(client.Value, webhooks, cancellationToken).ConfigureAwait(false));
    }
}

public sealed class CreateOwnerWebhookSubscriptionHandler(
    IIntegrationClientRepository clients, BusinessAccess access, IWebhookRepository webhooks, ISecretSealer sealer, ISecureRandom random, IClock clock)
    : ICommandHandler<CreateOwnerWebhookSubscriptionCommand, WebhookSubscriptionCreatedDto>
{
    public async Task<Result<WebhookSubscriptionCreatedDto>> Handle(CreateOwnerWebhookSubscriptionCommand request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var client = await OwnerIntegrationClients.RequireOwnedAsync(clients, access, request.ClientId, cancellationToken).ConfigureAwait(false);
        if (client.IsFailure)
        {
            return client.Error;
        }

        if (!client.Value.Scopes.Contains(PartnerScopes.Webhooks, StringComparer.Ordinal))
        {
            return IntegrationErrors.WebhooksScopeMissing;
        }

        return await WebhookOperations.CreateAsync(client.Value, request.Url, request.EventTypes, webhooks, sealer, random, clock, cancellationToken)
            .ConfigureAwait(false);
    }
}

public sealed class DeleteOwnerWebhookSubscriptionHandler(
    IIntegrationClientRepository clients, BusinessAccess access, IWebhookRepository webhooks, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<DeleteOwnerWebhookSubscriptionCommand>
{
    public const string Reason = "deleted_by_owner";

    public async Task<Result> Handle(DeleteOwnerWebhookSubscriptionCommand request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var client = await OwnerIntegrationClients.RequireOwnedAsync(clients, access, request.ClientId, cancellationToken).ConfigureAwait(false);
        if (client.IsFailure)
        {
            return client.Error;
        }

        if (currentUser.ActorId is not { } actor)
        {
            return CommonErrors.Unauthorized;
        }

        return await WebhookOperations.DeleteAsync(client.Value, request.SubscriptionId, actor, Reason, webhooks, clock, cancellationToken).ConfigureAwait(false);
    }
}

public sealed class ListOwnerWebhookDeliveriesHandler(IIntegrationClientRepository clients, BusinessAccess access, IWebhookRepository webhooks)
    : IQueryHandler<ListOwnerWebhookDeliveriesQuery, PagedResult<WebhookDeliveryDto>>
{
    public async Task<Result<PagedResult<WebhookDeliveryDto>>> Handle(ListOwnerWebhookDeliveriesQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var client = await OwnerIntegrationClients.RequireOwnedAsync(clients, access, request.ClientId, cancellationToken).ConfigureAwait(false);
        if (client.IsFailure)
        {
            return client.Error;
        }

        return await WebhookOperations.ListDeliveriesAsync(client.Value, request.Page, webhooks, cancellationToken).ConfigureAwait(false);
    }
}

public sealed class RedeliverOwnerWebhookHandler(IIntegrationClientRepository clients, BusinessAccess access, IWebhookRepository webhooks, IClock clock)
    : ICommandHandler<RedeliverOwnerWebhookCommand, WebhookDeliveryDto>
{
    public async Task<Result<WebhookDeliveryDto>> Handle(RedeliverOwnerWebhookCommand request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var client = await OwnerIntegrationClients.RequireOwnedAsync(clients, access, request.ClientId, cancellationToken).ConfigureAwait(false);
        if (client.IsFailure)
        {
            return client.Error;
        }

        return await WebhookOperations.RedeliverAsync(client.Value, request.DeliveryId, webhooks, clock, cancellationToken).ConfigureAwait(false);
    }
}

public sealed class ListOwnerClientRequestsHandler(IIntegrationClientRepository clients, BusinessAccess access, IPartnerRequestLog log)
    : IQueryHandler<ListOwnerClientRequestsQuery, PagedResult<PartnerRequestLogItem>>
{
    public async Task<Result<PagedResult<PartnerRequestLogItem>>> Handle(ListOwnerClientRequestsQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var client = await OwnerIntegrationClients.RequireOwnedAsync(clients, access, request.ClientId, cancellationToken).ConfigureAwait(false);
        if (client.IsFailure)
        {
            return client.Error;
        }

        return await log.ListAsync(client.Value.Id.Value, request.Page, cancellationToken).ConfigureAwait(false);
    }
}
