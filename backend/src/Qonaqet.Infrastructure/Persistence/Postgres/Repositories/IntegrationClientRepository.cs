using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Features.Integration.Common;
using Qonaqet.Domain.Integration;
using Qonaqet.Infrastructure.Identity;

namespace Qonaqet.Infrastructure.Persistence.Postgres.Repositories;

/// <summary><c>integration_clients</c> EF Core üzərində; ləğv olunmuşları qlobal soft-delete filtri gizlədir.</summary>
public sealed class IntegrationClientRepository(QonaqetDbContext context) : IIntegrationClientRepository
{
    public void Add(IntegrationClient client) => context.Set<IntegrationClient>().Add(client);

    public async Task<IntegrationClient?> GetAsync(IntegrationClientId id, CancellationToken cancellationToken) =>
        await context.Set<IntegrationClient>().FirstOrDefaultAsync(c => c.Id == id, cancellationToken).ConfigureAwait(false);

    public async Task<IntegrationClient?> FindByClientIdAsync(string clientId, CancellationToken cancellationToken) =>
        await context.Set<IntegrationClient>().FirstOrDefaultAsync(c => c.ClientId == clientId, cancellationToken).ConfigureAwait(false);

    public Task<IReadOnlyList<IntegrationClient>> ListAsync(
        IntegrationOwnerType? ownerType, Guid? ownerId, int limit, CancellationToken cancellationToken) =>
        ListAsync(context.Set<IntegrationClient>(), ownerType, ownerId, limit, cancellationToken);

    // Admin siyahısı ("silinmişləri göstər"): qlobal soft-delete filtri yalnız burada keçilir.
    public Task<IReadOnlyList<IntegrationClient>> ListIncludingDeletedAsync(
        IntegrationOwnerType? ownerType, Guid? ownerId, int limit, CancellationToken cancellationToken) =>
        ListAsync(context.Set<IntegrationClient>().IgnoreQueryFilters(), ownerType, ownerId, limit, cancellationToken);

    public async Task<IntegrationClient?> GetIncludingDeletedAsync(IntegrationClientId id, CancellationToken cancellationToken) =>
        await context.Set<IntegrationClient>().IgnoreQueryFilters().FirstOrDefaultAsync(c => c.Id == id, cancellationToken).ConfigureAwait(false);

    private static async Task<IReadOnlyList<IntegrationClient>> ListAsync(
        IQueryable<IntegrationClient> source, IntegrationOwnerType? ownerType, Guid? ownerId, int limit, CancellationToken cancellationToken)
    {
        var query = source.AsNoTracking();
        if (ownerType is { } type)
        {
            query = query.Where(c => c.OwnerType == type);
        }

        if (ownerId is { } owner)
        {
            query = query.Where(c => c.OwnerId == owner);
        }

        return await query.OrderByDescending(c => c.CreatedAt).Take(limit).ToListAsync(cancellationToken).ConfigureAwait(false);
    }

    public async Task<IReadOnlyList<IntegrationClient>> ListForBusinessesAsync(IReadOnlyCollection<Guid> businessIds, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(businessIds);
        if (businessIds.Count == 0)
        {
            return [];
        }

        var ids = businessIds.ToList();
        return await context.Set<IntegrationClient>().AsNoTracking()
            .Where(c => c.OwnerType == IntegrationOwnerType.Business && EF.Property<List<Guid>>(c, "_businessIds").Any(b => ids.Contains(b)))
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync(cancellationToken).ConfigureAwait(false);
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken) => context.SaveChangesAsync(cancellationToken);
}

/// <summary>İnteqrasiya platformasının DI qeydiyyatı.</summary>
public static class IntegrationRegistration
{
    public static IServiceCollection AddIntegration(this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);
        services.AddScoped<IIntegrationClientRepository, IntegrationClientRepository>();
        services.AddScoped<PartnerAccess>();
        services.AddScoped<IPartnerFunding, PartnerFunding>();
        services.AddScoped<IWebhookRepository, WebhookRepository>();
        services.AddScoped<IPartnerRequestLog, PartnerRequestLog>();
        services.AddSingleton<ISecretSealer, AesSecretSealer>();
        services.AddScoped<IWebhookSender, Integration.HttpWebhookSender>();
        // Yalnız ictimai ünvanlara, proxy-siz və yönləndirməsiz (SSRF; E20-T01).
        services.AddHttpClient(Integration.HttpWebhookSender.ClientName, c => c.Timeout = TimeSpan.FromSeconds(10))
            .ConfigurePrimaryHttpMessageHandler(sp => Integration.OutboundAddressPolicy.CreateHandler(
                Integration.OutboundAddressPolicy.AllowsPrivateNetworks(sp.GetRequiredService<IConfiguration>(), sp.GetRequiredService<IHostEnvironment>())));
        services.AddSingleton<IPartnerTokenIssuer, JwtPartnerTokenIssuer>();
        return services;
    }
}
