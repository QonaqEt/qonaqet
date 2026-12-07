using Microsoft.Extensions.DependencyInjection;
using MongoDB.Driver;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Domain.PublicSite;
using Qonaqet.SharedKernel;

namespace Qonaqet.Infrastructure.Persistence.Mongo.Repositories;

public sealed class InquiryRepository(MongoContext context, IAggregateTracker tracker, IOutbox outbox, IClock clock)
    : SoftDeleteRepository<Inquiry, InquiryId>(context, tracker, outbox, clock, PublicSiteCollectionNames.Inquiries), IInquiryRepository
{
    public Task<long> CountByEmailSinceAsync(string email, DateTimeOffset since, CancellationToken cancellationToken) =>
        Collection.CountDocumentsAsync(
            Active(Filter.And(Filter.Eq(x => x.Email, email), Filter.Gte(x => x.CreatedAt, since))),
            cancellationToken: cancellationToken);
}

public static class PublicSiteCollectionNames
{
    public const string Inquiries = "inquiries";
}

/// <summary>Landing formaları (müraciətlər) sahəsinin DI qeydiyyatı.</summary>
public static class PublicSiteRegistration
{
    public static IServiceCollection AddPublicSite(this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);
        services.AddScoped<IInquiryRepository, InquiryRepository>();
        return services;
    }
}
