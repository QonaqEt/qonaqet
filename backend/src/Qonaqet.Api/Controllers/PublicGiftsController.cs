using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Qonaqet.Application.Features.Gifts.Commands.ClaimGiftToAccount;
using Qonaqet.Application.Features.Gifts.Commands.OpenPublicGift;
using Qonaqet.Application.Features.Gifts.Common;
using Qonaqet.Application.Features.Gifts.Queries.GetPublicGiftPreview;
using Qonaqet.Infrastructure.Web;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Api.Controllers;

/// <summary>
/// İctimai hədiyyə səhifəsinin API-si (<c>/g/{token}</c>, login tələb etmir). Token bearer-dir: endpoint rate-limitlidir, token heç vaxt
/// loglanmır (trace-lərdə yol maskalanır, <see cref="Infrastructure.Observability.SensitivePathRedactor"/>).
/// </summary>
[ApiController]
[Route("api/v1/public/gifts")]
[EnableRateLimiting(RateLimitPolicies.GiftLink)]
public sealed class PublicGiftsController(ISender sender) : ControllerBase
{
    [HttpGet("{token}")]
    [ProducesResponseType<PublicGiftDto>(Microsoft.AspNetCore.Http.StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(string token, CancellationToken cancellationToken) =>
        (await sender.Send(new OpenPublicGiftCommand(token), cancellationToken)).ToActionResult();

    /// <summary>Önizləmə (tema + göndərən): açılış sayılmır. Landing server render-i bir IP-dən gəldiyi üçün limiti ayrıdır.</summary>
    [HttpGet("{token}/preview")]
    [EnableRateLimiting(RateLimitPolicies.GiftPreview)]
    [ProducesResponseType<PublicGiftPreviewDto>(Microsoft.AspNetCore.Http.StatusCodes.Status200OK)]
    public async Task<IActionResult> Preview(string token, CancellationToken cancellationToken) =>
        (await sender.Send(new GetPublicGiftPreviewQuery(token), cancellationToken)).ToActionResult();

    /// <summary>"Hesabıma əlavə et" (login tələb edir): hədiyyə hesaba bağlanır, link işləməyə davam edir.</summary>
    [HttpPost("{token}/claim")]
    [ProducesResponseType<ReceivedGiftDto>(Microsoft.AspNetCore.Http.StatusCodes.Status200OK)]
    public async Task<IActionResult> Claim(string token, CancellationToken cancellationToken) =>
        (await sender.Send(new ClaimGiftToAccountCommand(token), cancellationToken)).ToActionResult();
}
