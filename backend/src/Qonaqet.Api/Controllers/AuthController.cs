using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Qonaqet.Application.Features.Auth.Commands.Logout;
using Qonaqet.Application.Features.Auth.Commands.RefreshSession;
using Qonaqet.Application.Features.Auth.Commands.SendOtp;
using Qonaqet.Application.Features.Auth.Commands.VerifyOtp;
using Qonaqet.Application.Features.Auth.Common;
using Qonaqet.Infrastructure.Web;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Api.Controllers;

/// <summary>Email OTP ilə giriş/qeydiyyat. İcazə qaydaları pipeline-dadır (<c>[PublicRequest]</c>).</summary>
[ApiController]
[Route("api/v1/auth")]
public sealed class AuthController(ISender sender) : ControllerBase
{
    [HttpPost("otp/send")]
    [EnableRateLimiting(RateLimitPolicies.Otp)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> SendOtp(SendOtpCommand command, CancellationToken cancellationToken) =>
        (await sender.Send(command, cancellationToken)).ToActionResult();

    [HttpPost("otp/verify")]
    [EnableRateLimiting(RateLimitPolicies.Otp)]
    [ProducesResponseType<OtpVerifiedDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> VerifyOtp(VerifyOtpCommand command, CancellationToken cancellationToken) =>
        (await sender.Send(command, cancellationToken)).ToActionResult();

    [HttpPost("refresh")]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    [ProducesResponseType<AuthTokensDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Refresh(RefreshSessionCommand command, CancellationToken cancellationToken) =>
        (await sender.Send(command, cancellationToken)).ToActionResult();

    [HttpPost("logout")]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Logout(LogoutCommand command, CancellationToken cancellationToken) =>
        (await sender.Send(command, cancellationToken)).ToActionResult();
}
