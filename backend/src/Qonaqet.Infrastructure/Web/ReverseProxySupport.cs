using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Configuration;

namespace Qonaqet.Infrastructure.Web;

/// <summary>
/// Reverse proxy arxasında klientin real IP-si (E20-T01, ASVS 5.0 V13). Rate limit-lər və audit log
/// <c>Connection.RemoteIpAddress</c>-dən istifadə edir; proxy (ingress, landing SSR, portal serverləri) arxasında bu,
/// proxy-nin ünvanı olur və bütün istifadəçilər bir limiti bölüşür. <c>X-Forwarded-For</c> yalnız
/// <c>ReverseProxy:KnownNetworks</c>-dəki (CIDR) şəbəkələrdən gələndə qəbul olunur, sağdan sola yalnız etibarlı hop-lar
/// keçilir — klientin özünün göndərdiyi saxta başlıq IP-ni dəyişə bilmir. Siyahı boşdursa başlıqlar nəzərə alınmır.
/// </summary>
public static class ReverseProxySupport
{
    public const string SectionName = "ReverseProxy";

    /// <summary>Bir sorğuda ən çox neçə proxy hop-u açılır (ingress → landing → API).</summary>
    public const int MaxHops = 3;

    public static ForwardedHeadersOptions CreateOptions(IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        var options = new ForwardedHeadersOptions
        {
            ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto,
            ForwardLimit = MaxHops,
            RequireHeaderSymmetry = false,
        };

        foreach (var cidr in configuration.GetSection($"{SectionName}:KnownNetworks").Get<string[]>() ?? [])
        {
            if (!System.Net.IPNetwork.TryParse(cidr.Trim(), out var network))
            {
                throw new InvalidOperationException($"{SectionName}:KnownNetworks: '{cidr}' düzgün CIDR deyil.");
            }

            options.KnownIPNetworks.Add(network);
        }

        return options;
    }

    public static bool IsConfigured(IConfiguration configuration) =>
        configuration.GetSection($"{SectionName}:KnownNetworks").Get<string[]>() is { Length: > 0 };

    /// <summary>Konfiqurasiya varsa forwarded başlıqlarını emal edir; yoxdursa heç nə etmir (socket ünvanı qalır).</summary>
    public static WebApplication UseQonaqetForwardedHeaders(this WebApplication app)
    {
        ArgumentNullException.ThrowIfNull(app);
        if (IsConfigured(app.Configuration))
        {
            app.UseForwardedHeaders(CreateOptions(app.Configuration));
        }

        return app;
    }
}
