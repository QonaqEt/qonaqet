using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Common;
using Qonaqet.Application.Common.Errors;
using Qonaqet.Application.Features.Integration.Common;
using Qonaqet.Domain.Integration;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;
using Qonaqet.SharedKernel.Validation;

namespace Qonaqet.Application.Features.Integration.Commands.PartnerWebhooks;

/// <summary>
/// <c>POST /partner/v1/webhooks</c> (<c>webhooks</c>): abunə — URL (HTTPS; sandbox client-də HTTP də) və hadisə növləri. İmza secret-i
/// (<c>whsec_…</c>) cavabda bir dəfə göstərilir; serverdə şifrəli saxlanılır (ADR 0008). Client başına ən çox 10 abunə.
/// </summary>
[RequiresRole(PartnerScopes.Webhooks)]
public sealed record CreateWebhookSubscriptionCommand(string Url, IReadOnlyList<string> EventTypes) : ICommand<WebhookSubscriptionCreatedDto>, IPostgresCommand;

/// <summary><c>DELETE /partner/v1/webhooks/{id}</c>: abunə soft delete olunur; yeni çatdırılma yaranmır.</summary>
[RequiresRole(PartnerScopes.Webhooks)]
public sealed record DeleteWebhookSubscriptionCommand(WebhookSubscriptionId SubscriptionId) : ICommand, IPostgresCommand;

/// <summary><c>POST /partner/v1/webhooks/deliveries/{deliveryId}/redeliver</c>: çatdırılmanı dərhal yenidən növbəyə qoyur.</summary>
[RequiresRole(PartnerScopes.Webhooks)]
public sealed record RedeliverWebhookCommand(Guid DeliveryId) : ICommand<WebhookDeliveryDto>, INonTransactionalCommand;

/// <summary><c>GET /partner/v1/webhooks</c>.</summary>
[RequiresRole(PartnerScopes.Webhooks)]
public sealed record ListWebhookSubscriptionsQuery : IQuery<IReadOnlyList<WebhookSubscriptionDto>>;

/// <summary><c>GET /partner/v1/webhooks/deliveries?page=&amp;pageSize=</c>: çatdırılmaların cari vəziyyəti (jurnal).</summary>
[RequiresRole(PartnerScopes.Webhooks)]
public sealed record ListWebhookDeliveriesQuery(PageRequest Page) : IQuery<PagedResult<WebhookDeliveryDto>>;

public sealed record WebhookSubscriptionDto(Guid Id, string Url, IReadOnlyList<string> EventTypes, bool IsActive, DateTimeOffset CreatedAt);

/// <param name="Secret">Yalnız bu cavabda; qəbul edən imzanı bununla yoxlayır.</param>
public sealed record WebhookSubscriptionCreatedDto(WebhookSubscriptionDto Subscription, string Secret);

public sealed record WebhookDeliveryDto(
    Guid DeliveryId, Guid SubscriptionId, Guid EventId, string EventType, WebhookDeliveryStatus Status, int Attempt, DateTimeOffset NextAttemptAt,
    int? ResponseCode, string? ResponseBodySnippet, DateTimeOffset UpdatedAt);

public static class WebhookMapping
{
    public const string SecretPurpose = "webhook-secret";

    public static WebhookSubscriptionDto ToDto(this WebhookSubscription s)
    {
        ArgumentNullException.ThrowIfNull(s);
        return new WebhookSubscriptionDto(s.Id.Value, s.Url, s.EventTypes, s.IsActive, s.CreatedAt);
    }

    public static WebhookDeliveryDto ToDto(this WebhookDelivery d)
    {
        ArgumentNullException.ThrowIfNull(d);
        return new WebhookDeliveryDto(
            d.DeliveryId, d.SubscriptionId, d.EventId, d.EventType, d.Status, d.Attempt, d.NextAttemptAt, d.ResponseCode, d.ResponseBodySnippet, d.CreatedAt);
    }
}

public sealed class CreateWebhookSubscriptionValidator : Validator<CreateWebhookSubscriptionCommand>
{
    public CreateWebhookSubscriptionValidator()
    {
        Rule("url", x => Uri.TryCreate(x.Url, UriKind.Absolute, out _), IntegrationErrors.WebhookUrlInvalid.Code, IntegrationErrors.WebhookUrlInvalid.Message);
        Rule(
            "eventTypes",
            x => x.EventTypes is { Count: > 0 } && x.EventTypes.All(WebhookEventTypes.IsKnown),
            "webhook_event_types_invalid",
            "Ən azı bir məlum hadisə növü seçin.");
    }
}

/// <summary>
/// Webhook əməliyyatlarının özü, artıq yoxlanılmış client üzərində: partnyor API-si (öz token-i) və biznes portalı (sahibin client-i, E17-T08)
/// eyni qaydaları işlədir.
/// </summary>
public static class WebhookOperations
{
    public static async Task<Result<WebhookSubscriptionCreatedDto>> CreateAsync(
        IntegrationClient client, string rawUrl, IReadOnlyList<string> eventTypes, IWebhookRepository webhooks, ISecretSealer sealer, ISecureRandom random,
        IClock clock, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(client);
        ArgumentNullException.ThrowIfNull(webhooks);
        ArgumentNullException.ThrowIfNull(sealer);
        ArgumentNullException.ThrowIfNull(random);
        ArgumentNullException.ThrowIfNull(clock);
        if (!Uri.TryCreate(rawUrl, UriKind.Absolute, out var url) || !WebhookSubscription.IsValidUrl(url, allowHttp: client.IsSandbox))
        {
            return IntegrationErrors.WebhookUrlInvalid;
        }

        var existing = await webhooks.ListSubscriptionsAsync(client.Id.Value, cancellationToken).ConfigureAwait(false);
        if (existing.Count >= WebhookSubscription.MaxPerClient)
        {
            return IntegrationErrors.WebhookLimitReached;
        }

        var secret = "whsec_" + random.Token(32);
        var subscription = WebhookSubscription.Create(client.Id.Value, url, eventTypes, sealer.Seal(WebhookMapping.SecretPurpose, secret), clock.UtcNow);
        webhooks.AddSubscription(subscription);
        await webhooks.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return new WebhookSubscriptionCreatedDto(subscription.ToDto(), secret);
    }

    public static async Task<Result> DeleteAsync(
        IntegrationClient client, WebhookSubscriptionId subscriptionId, Guid actorId, string reason, IWebhookRepository webhooks, IClock clock,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(client);
        ArgumentNullException.ThrowIfNull(webhooks);
        ArgumentNullException.ThrowIfNull(clock);
        var subscription = await webhooks.GetSubscriptionAsync(subscriptionId, cancellationToken).ConfigureAwait(false);
        if (subscription is null || subscription.ClientId != client.Id.Value)
        {
            return IntegrationErrors.WebhookNotFound;
        }

        subscription.SoftDelete(clock.UtcNow, actorId, reason);
        await webhooks.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Result.Success();
    }

    public static async Task<Result<WebhookDeliveryDto>> RedeliverAsync(
        IntegrationClient client, Guid deliveryId, IWebhookRepository webhooks, IClock clock, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(client);
        ArgumentNullException.ThrowIfNull(webhooks);
        ArgumentNullException.ThrowIfNull(clock);
        var latest = await webhooks.LatestAsync(deliveryId, cancellationToken).ConfigureAwait(false);
        if (latest is null || latest.ClientId != client.Id.Value)
        {
            return IntegrationErrors.WebhookDeliveryNotFound;
        }

        if (latest.Status is WebhookDeliveryStatus.Sending or WebhookDeliveryStatus.Pending)
        {
            return latest.ToDto(); // artıq növbədədir
        }

        var queued = latest.Redeliver(clock.UtcNow);
        return await webhooks.TryAppendAsync(queued, cancellationToken).ConfigureAwait(false) ? queued.ToDto() : IntegrationErrors.WebhookDeliveryBusy;
    }

    public static async Task<IReadOnlyList<WebhookSubscriptionDto>> ListAsync(IntegrationClient client, IWebhookRepository webhooks, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(client);
        ArgumentNullException.ThrowIfNull(webhooks);
        return (await webhooks.ListSubscriptionsAsync(client.Id.Value, cancellationToken).ConfigureAwait(false)).Select(s => s.ToDto()).ToList();
    }

    public static async Task<PagedResult<WebhookDeliveryDto>> ListDeliveriesAsync(
        IntegrationClient client, PageRequest page, IWebhookRepository webhooks, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(client);
        ArgumentNullException.ThrowIfNull(webhooks);
        var result = await webhooks.ListLatestForClientAsync(client.Id.Value, page, cancellationToken).ConfigureAwait(false);
        return new PagedResult<WebhookDeliveryDto>([.. result.Items.Select(d => d.ToDto())], result.Total);
    }
}

public sealed class CreateWebhookSubscriptionHandler(
    PartnerAccess access, IWebhookRepository webhooks, ISecretSealer sealer, ISecureRandom random, IClock clock)
    : ICommandHandler<CreateWebhookSubscriptionCommand, WebhookSubscriptionCreatedDto>
{
    public async Task<Result<WebhookSubscriptionCreatedDto>> Handle(CreateWebhookSubscriptionCommand request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var client = await access.RequireAsync(cancellationToken).ConfigureAwait(false);
        return client.IsFailure
            ? client.Error
            : await WebhookOperations.CreateAsync(client.Value, request.Url, request.EventTypes, webhooks, sealer, random, clock, cancellationToken).ConfigureAwait(false);
    }
}

public sealed class DeleteWebhookSubscriptionHandler(PartnerAccess access, IWebhookRepository webhooks, IClock clock)
    : ICommandHandler<DeleteWebhookSubscriptionCommand>
{
    public async Task<Result> Handle(DeleteWebhookSubscriptionCommand request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var client = await access.RequireAsync(cancellationToken).ConfigureAwait(false);
        return client.IsFailure
            ? client.Error
            : await WebhookOperations.DeleteAsync(client.Value, request.SubscriptionId, client.Value.Id.Value, "partner_deleted", webhooks, clock, cancellationToken)
                .ConfigureAwait(false);
    }
}

public sealed class RedeliverWebhookHandler(PartnerAccess access, IWebhookRepository webhooks, IClock clock)
    : ICommandHandler<RedeliverWebhookCommand, WebhookDeliveryDto>
{
    public async Task<Result<WebhookDeliveryDto>> Handle(RedeliverWebhookCommand request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var client = await access.RequireAsync(cancellationToken).ConfigureAwait(false);
        return client.IsFailure
            ? client.Error
            : await WebhookOperations.RedeliverAsync(client.Value, request.DeliveryId, webhooks, clock, cancellationToken).ConfigureAwait(false);
    }
}

public sealed class ListWebhookSubscriptionsHandler(PartnerAccess access, IWebhookRepository webhooks)
    : IQueryHandler<ListWebhookSubscriptionsQuery, IReadOnlyList<WebhookSubscriptionDto>>
{
    public async Task<Result<IReadOnlyList<WebhookSubscriptionDto>>> Handle(ListWebhookSubscriptionsQuery request, CancellationToken cancellationToken)
    {
        var client = await access.RequireAsync(cancellationToken).ConfigureAwait(false);
        if (client.IsFailure)
        {
            return client.Error;
        }

        return Result<IReadOnlyList<WebhookSubscriptionDto>>.Success(await WebhookOperations.ListAsync(client.Value, webhooks, cancellationToken).ConfigureAwait(false));
    }
}

public sealed class ListWebhookDeliveriesHandler(PartnerAccess access, IWebhookRepository webhooks)
    : IQueryHandler<ListWebhookDeliveriesQuery, PagedResult<WebhookDeliveryDto>>
{
    public async Task<Result<PagedResult<WebhookDeliveryDto>>> Handle(ListWebhookDeliveriesQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var client = await access.RequireAsync(cancellationToken).ConfigureAwait(false);
        return client.IsFailure
            ? client.Error
            : await WebhookOperations.ListDeliveriesAsync(client.Value, request.Page, webhooks, cancellationToken).ConfigureAwait(false);
    }
}
