using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Common.Errors;
using Qonaqet.Domain.Categories;
using Qonaqet.Domain.Corporate;
using Qonaqet.Domain.Social;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Campaigns.Queries;

/// <summary>
/// <c>GET public/campaigns/{slug}</c> (anonim, 60 saniyə keş): landing-in <c>/kampaniya/:slug</c> səhifəsi. Qaralama kampaniya
/// görünmür (404); bitmiş kampaniya arxiv kimi qaytarılır. Yalnız aqreqatlar: ianəçilər, alanlar və şəxsi məlumat yoxdur.
/// Kateqoriyanın adı yalnız <c>Public</c> kateqoriyada verilir (həssas kateqoriya adı ictimai səhifədə çəkilmir).
/// </summary>
[PublicRequest]
public sealed record GetPublicCampaignQuery(string Slug) : IQuery<PublicCampaignDto>;

public sealed record PublicCampaignDto(
    Guid Id, string Title, string Slug, string Description, Guid? BannerFileId, string? CategoryName, string? SponsorName,
    DateTimeOffset StartsAt, DateTimeOffset EndsAt, long GoalQepik, long RaisedQepik, int ProgressPercent, bool IsEnded);

public sealed class GetPublicCampaignHandler(
    ICampaignRepository campaigns, ICategoryRepository categories, ICorporateRepository corporates, ICache cache, IClock clock)
    : IQueryHandler<GetPublicCampaignQuery, PublicCampaignDto>
{
    public static readonly TimeSpan CacheDuration = TimeSpan.FromSeconds(60);

    public async Task<Result<PublicCampaignDto>> Handle(GetPublicCampaignQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        if (!Campaign.IsValidSlug(request.Slug))
        {
            return DonationErrors.CampaignNotFound;
        }

        var dto = await cache.GetOrSetAsync($"public:campaign:v1:{request.Slug}", CacheDuration, async ct =>
        {
            var campaign = await campaigns.GetBySlugAsync(request.Slug, ct).ConfigureAwait(false);
            if (campaign is null || campaign.Status == CampaignStatus.Draft)
            {
                return null;
            }

            var category = await categories.GetAsync(campaign.CategoryId, ct).ConfigureAwait(false);
            var sponsor = campaign.CorporateId is { } corporateId
                ? await corporates.GetAsync(CorporateId.From(corporateId), ct).ConfigureAwait(false)
                : null;
            var isEnded = campaign.Status == CampaignStatus.Ended || clock.UtcNow >= campaign.EndsAt;
            return new PublicCampaignDto(
                campaign.Id.Value, campaign.Title, campaign.Slug, campaign.Description, campaign.BannerFileId,
                category is { PrivacyLevel: CategoryPrivacyLevel.Public } ? category.Name : null, sponsor?.Name,
                campaign.StartsAt, campaign.EndsAt, campaign.GoalQepik, campaign.RaisedQepik, campaign.ProgressPercent, isEnded);
        }, cancellationToken).ConfigureAwait(false);

        return dto is null ? DonationErrors.CampaignNotFound : dto;
    }
}
