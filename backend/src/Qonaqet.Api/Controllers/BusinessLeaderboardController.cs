using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Qonaqet.Application.Features.Businesses.Commands.BusinessCertificates;
using Qonaqet.Domain.Businesses;
using Qonaqet.Domain.Leaderboard;
using Qonaqet.Infrastructure.Web;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Api.Controllers;

/// <summary>
/// Biznes portalı → Reytinq (E17-T09): biznesin lövhələrdəki yeri və "Ayın ən qonaqpərvər biznesi" sertifikatı (PDF, Worker-də yaradılır).
/// Yalnız sahib; icazə handler-də yoxlanılır.
/// </summary>
[ApiController]
[Route("api/v1/business/{businessId:guid}")]
public sealed class BusinessLeaderboardController(ISender sender) : ControllerBase
{
    [HttpGet("leaderboard")]
    [ProducesResponseType<BusinessStandingDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Standing(Guid businessId, CancellationToken cancellationToken) =>
        (await sender.Send(new GetBusinessStandingQuery(BusinessId.From(businessId)), cancellationToken)).ToActionResult();

    /// <summary>Sertifikat sorğusu (<c>202</c>); PDF hazır olanda <c>…/file</c> ilə endirilir.</summary>
    [HttpPost("certificates")]
    [ProducesResponseType<BusinessCertificateDto>(StatusCodes.Status202Accepted)]
    public async Task<IActionResult> RequestCertificate(Guid businessId, CertificateRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var result = await sender.Send(new RequestBusinessCertificateCommand(BusinessId.From(businessId), request.PeriodKey ?? string.Empty), cancellationToken);
        return result.IsSuccess ? StatusCode(StatusCodes.Status202Accepted, result.Value) : result.ToActionResult();
    }

    [HttpGet("certificates/{certificateId:guid}")]
    [ProducesResponseType<BusinessCertificateDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Certificate(Guid businessId, Guid certificateId, CancellationToken cancellationToken) =>
        (await sender.Send(new GetBusinessCertificateQuery(BusinessId.From(businessId), BusinessCertificateId.From(certificateId)), cancellationToken))
        .ToActionResult();

    [HttpGet("certificates/{certificateId:guid}/file")]
    [ProducesResponseType<byte[]>(StatusCodes.Status200OK, "application/pdf")]
    public async Task<IActionResult> CertificateFile(Guid businessId, Guid certificateId, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new DownloadBusinessCertificateQuery(BusinessId.From(businessId), BusinessCertificateId.From(certificateId)), cancellationToken);
        return result.IsSuccess ? File(result.Value.Content, result.Value.ContentType, result.Value.FileName) : result.ToActionResult();
    }

    public sealed record CertificateRequest(string? PeriodKey);
}
