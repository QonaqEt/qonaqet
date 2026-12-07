using Qonaqet.Domain.PublicSite;

namespace Qonaqet.Application.Abstractions.Persistence;

/// <summary><c>inquiries</c>: landing formalarından gələn partnyor müraciətləri və korporativ sorğular.</summary>
public interface IInquiryRepository : IRepository<Inquiry, InquiryId>
{
    /// <summary>Eyni email-dən <paramref name="since"/>-dən bəri gələn müraciətlər (təkrar göndərişə qarşı).</summary>
    Task<long> CountByEmailSinceAsync(string email, DateTimeOffset since, CancellationToken cancellationToken);
}
