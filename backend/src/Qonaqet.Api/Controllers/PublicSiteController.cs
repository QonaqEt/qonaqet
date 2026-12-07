using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Qonaqet.Application.Features.Campaigns.Queries;
using Qonaqet.Application.Features.PublicSite.Commands.SubmitCorporateInquiry;
using Qonaqet.Application.Features.PublicSite.Commands.SubmitPartnerApplication;
using Qonaqet.Application.Features.PublicSite.Common;
using Qonaqet.Application.Features.PublicSite.Queries.GetPublicStats;
using Qonaqet.Application.Features.Social.Queries.GetPoolsSummary;
using Qonaqet.Infrastructure.Web;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Api.Controllers;

/// <summary>İctimai (anonim) aqreqatlar: landing sayğacları, hovuz xülasəsi, aktiv kampaniyalar.</summary>
[ApiController]
[Route("api/v1")]
public sealed class PublicSiteController(ISender sender) : ControllerBase
{
    [HttpGet("public/stats")]
    [ProducesResponseType<PublicStatsDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Stats(CancellationToken cancellationToken) =>
        (await sender.Send(new GetPublicStatsQuery(), cancellationToken)).ToActionResult();

    [HttpGet("pools/summary")]
    [ProducesResponseType<IReadOnlyList<PoolSummaryDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> PoolsSummary(CancellationToken cancellationToken) =>
        (await sender.Send(new GetPoolsSummaryQuery(), cancellationToken)).ToActionResult();

    [HttpGet("campaigns/active")]
    [ProducesResponseType<IReadOnlyList<ActiveCampaignDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ActiveCampaigns(CancellationToken cancellationToken) =>
        (await sender.Send(new GetActiveCampaignsQuery(), cancellationToken)).ToActionResult();

    /// <summary>Landing <c>/kampaniya/:slug</c>: aktiv və ya bitmiş (arxiv) kampaniya, yalnız aqreqatlar.</summary>
    [HttpGet("public/campaigns/{slug}")]
    [ProducesResponseType<PublicCampaignDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Campaign(string slug, CancellationToken cancellationToken) =>
        (await sender.Send(new GetPublicCampaignQuery(slug), cancellationToken)).ToActionResult();

    /// <summary>Landing "Partnyor ol" forması (anonim, spam qorumalı: IP limiti, honeypot, email başına gündəlik limit).</summary>
    [HttpPost("public/partner-applications")]
    [EnableRateLimiting(RateLimitPolicies.PublicForm)]
    [ProducesResponseType<InquiryReceivedDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> PartnerApplication([FromBody] SubmitPartnerApplicationCommand command, CancellationToken cancellationToken) =>
        (await sender.Send(command, cancellationToken)).ToActionResult();

    /// <summary>Landing "Əlaqə" forması (korporativ hədiyyə və CSR; anonim, spam qorumalı).</summary>
    [HttpPost("public/corporate-inquiries")]
    [EnableRateLimiting(RateLimitPolicies.PublicForm)]
    [ProducesResponseType<InquiryReceivedDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> CorporateInquiry([FromBody] SubmitCorporateInquiryCommand command, CancellationToken cancellationToken) =>
        (await sender.Send(command, cancellationToken)).ToActionResult();
}
