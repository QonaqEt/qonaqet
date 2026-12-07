using System.Text.Json;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.DependencyInjection;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Infrastructure.Caching;
using Qonaqet.SharedKernel;

namespace Qonaqet.Infrastructure.Web;

/// <summary>
/// Endpoint rate limit siyasətləri (Valkey üzərində, bütün instanslar üçün ümumi). Controller-də
/// <c>[EnableRateLimiting(RateLimitPolicies.Otp)]</c> ilə tətbiq olunur. Partition: klient IP-si.
/// </summary>
public static class RateLimitPolicies
{
    /// <summary>OTP göndər/yoxla: IP başına dəqiqədə 10.</summary>
    public const string Otp = "otp";

    /// <summary>Token yeniləmə və çıxış: IP başına dəqiqədə 30.</summary>
    public const string Auth = "auth";

    /// <summary>Claim yaratma və kodların göstərilməsi: istifadəçi (yoxdursa IP) başına dəqiqədə 20.</summary>
    public const string Claim = "claim";

    /// <summary>Kod yoxlama/təhvil (biznes): istifadəçi başına dəqiqədə 60 — qısa kodun təxmin edilməsinə qarşı.</summary>
    public const string Redeem = "redeem";

    /// <summary>Hədiyyə linki (ictimai səhifə, paylaşma/yeniləmə): istifadəçi (yoxdursa IP) başına dəqiqədə 30 — token bearer-dir.</summary>
    public const string GiftLink = "gift-link";

    /// <summary>
    /// Hədiyyə önizləməsi (landing SSR və link önizləmələri): IP başına dəqiqədə 600 — landing serveri bütün ziyarətçilər üçün bir IP-dən
    /// gəlir. Token 32 təsadüfi baytdır, ona görə yüksək limit təxmin etməyə imkan vermir; önizləmə məzmun və kod qaytarmır.
    /// </summary>
    public const string GiftPreview = "gift-preview";

    /// <summary>Landing formaları (partnyor müraciəti, korporativ sorğu; anonim): IP başına 10 dəqiqədə 5.</summary>
    public const string PublicForm = "public-form";

    /// <summary>Ödəniş statusu (tətbiq sorğulayır): istifadəçi (yoxdursa IP) başına dəqiqədə 60.</summary>
    public const string Payment = "payment";

    /// <summary>Provayder callback-i (anonim, imzasız): IP başına dəqiqədə 120.</summary>
    public const string PaymentCallback = "payment-callback";

    /// <summary>
    /// Partner API: client başına dəqiqədə client-in öz limiti (<c>integration_clients.rate_limit_per_minute</c>, token-in <c>rate_limit</c>
    /// claim-indən). Token yoxdursa IP başına dəqiqədə 30.
    /// </summary>
    public const string Partner = "partner";

    public const int PartnerAnonymousLimit = 30;

    public static readonly Error RateLimited = Error.TooManyRequests("rate_limited", "Çox sayda sorğu. Bir az sonra yenidən cəhd edin.");

    public static IServiceCollection AddQonaqetRateLimits(this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);
        return services.AddRateLimiter(o =>
        {
            o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            o.OnRejected = async (context, cancellationToken) =>
            {
                if (context.Lease.TryGetMetadata(System.Threading.RateLimiting.MetadataName.RetryAfter, out var retryAfter))
                {
                    context.HttpContext.Response.Headers.RetryAfter = ((int)Math.Ceiling(retryAfter.TotalSeconds)).ToString(System.Globalization.CultureInfo.InvariantCulture);
                }

                context.HttpContext.Response.ContentType = "application/problem+json";
                await JsonSerializer.SerializeAsync(context.HttpContext.Response.Body, RateLimited.ToProblemDetails(), cancellationToken: cancellationToken)
                    .ConfigureAwait(false);
            };
            o.AddValkeyFixedWindowPolicy(Otp, ClientIp, 10, TimeSpan.FromMinutes(1));
            o.AddValkeyFixedWindowPolicy(Auth, ClientIp, 30, TimeSpan.FromMinutes(1));
            o.AddValkeyFixedWindowPolicy(Claim, UserOrIp, 20, TimeSpan.FromMinutes(1));
            o.AddValkeyFixedWindowPolicy(Redeem, UserOrIp, 60, TimeSpan.FromMinutes(1));
            o.AddValkeyFixedWindowPolicy(Payment, UserOrIp, 60, TimeSpan.FromMinutes(1));
            o.AddValkeyFixedWindowPolicy(GiftLink, UserOrIp, 30, TimeSpan.FromMinutes(1));
            o.AddValkeyFixedWindowPolicy(GiftPreview, ClientIp, 600, TimeSpan.FromMinutes(1));
            o.AddValkeyFixedWindowPolicy(PaymentCallback, ClientIp, 120, TimeSpan.FromMinutes(1));
            o.AddValkeyFixedWindowPolicy(PublicForm, ClientIp, 5, TimeSpan.FromMinutes(10));
            o.AddPolicy(Partner, context =>
            {
                var (key, limit) = PartnerPartition(context);
                return RateLimitPartition.Get(
                    $"{Partner}:{key}",
                    k => new ValkeyWindowRateLimiter(context.RequestServices.GetRequiredService<IRateLimitStore>(), k, limit, TimeSpan.FromMinutes(1)));
            });
        });
    }

    private static string UserOrIp(HttpContext context) =>
        context.User.FindFirst("sub")?.Value is { Length: > 0 } sub ? $"u:{sub}" : $"ip:{ClientIp(context)}";

    private static (string Key, int Limit) PartnerPartition(HttpContext context)
    {
        if (context.User.FindFirst("sub")?.Value is { Length: > 0 } sub
            && int.TryParse(context.User.FindFirst("rate_limit")?.Value, System.Globalization.NumberStyles.Integer, System.Globalization.CultureInfo.InvariantCulture, out var limit)
            && limit > 0)
        {
            return ($"c:{sub}:{limit}", limit);
        }

        return ($"ip:{ClientIp(context)}", PartnerAnonymousLimit);
    }

    private static string ClientIp(HttpContext context) => context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
}
