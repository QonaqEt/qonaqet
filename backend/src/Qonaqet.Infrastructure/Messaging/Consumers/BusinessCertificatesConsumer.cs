using Microsoft.Extensions.DependencyInjection;
using Qonaqet.Application.Features.Businesses.Commands.BusinessCertificates;
using Qonaqet.Domain.Leaderboard;
using Qonaqet.Infrastructure.Messaging.Inbox;
using Qonaqet.Infrastructure.Persistence.Postgres;

namespace Qonaqet.Infrastructure.Messaging.Consumers;

/// <summary>
/// Reytinq sertifikatlarının consumer-i ("business-certificates", Worker): <see cref="BusinessCertificateRequested"/> →
/// <see cref="BusinessCertificateRenderer"/> (Playwright yalnız Worker-də qeydiyyatdadır). Renderer yalnız <c>Pending</c> sorğunu emal edir.
/// </summary>
public sealed class BusinessCertificatesConsumer(IServiceScopeFactory scopes) : IIntegrationEventConsumer
{
    public static readonly string CertificateRequestedType = typeof(BusinessCertificateRequested).FullName!;

    public string Name => "business-certificates";

    public IReadOnlyCollection<string> EventTypes { get; } = [CertificateRequestedType];

    public async Task HandleAsync(IntegrationMessage message, QonaqetDbContext context, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(message);
        await using var scope = scopes.CreateAsyncScope();
        var renderer = ActivatorUtilities.CreateInstance<BusinessCertificateRenderer>(scope.ServiceProvider);
        await renderer.RenderAsync(BusinessCertificateId.From(SocialEventsConsumer.GuidField(message, "certificateId")), cancellationToken).ConfigureAwait(false);
    }
}
