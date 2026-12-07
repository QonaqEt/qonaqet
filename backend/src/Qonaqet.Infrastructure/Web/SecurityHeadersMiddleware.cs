using Microsoft.AspNetCore.Http;

namespace Qonaqet.Infrastructure.Web;

/// <summary>
/// API cavablarının təhlükəsizlik başlıqları (E20-T01, ASVS 5.0 V3 və V4). API yalnız JSON qaytarır: brauzer cavabı
/// sənəd kimi göstərməməli, frame-ə qoymamalı və keşləməməlidir. Cavab artıq <c>Cache-Control</c> qoyubsa
/// (məsələn, ictimai statistika) o saxlanılır. HSTS TLS-i bitirən ingress-də qoyulur (docs/security/asvs-l2.md).
/// </summary>
public sealed class SecurityHeadersMiddleware(RequestDelegate next)
{
    public Task InvokeAsync(HttpContext context)
    {
        ArgumentNullException.ThrowIfNull(context);
        context.Response.OnStarting(() =>
        {
            var headers = context.Response.Headers;
            headers.XContentTypeOptions = "nosniff";
            headers.XFrameOptions = "DENY";
            headers.ContentSecurityPolicy = "default-src 'none'; frame-ancestors 'none'";
            headers["Referrer-Policy"] = "no-referrer";
            if (string.IsNullOrEmpty(headers.CacheControl))
            {
                headers.CacheControl = "no-store";
            }

            return Task.CompletedTask;
        });
        return next(context);
    }
}
