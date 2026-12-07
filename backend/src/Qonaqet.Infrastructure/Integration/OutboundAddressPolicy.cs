using System.Net;
using System.Net.Sockets;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;

namespace Qonaqet.Infrastructure.Integration;

/// <summary>
/// Partnyorun verdiyi webhook URL-inə qoşulma siyasəti (E20-T01, SSRF). URL-i partnyor yazır, cavabın başlanğıcı isə
/// portalın çatdırılma logunda göstərilir: daxili şəbəkəyə (Mongo, Valkey, metadata servisi 169.254.169.254, …)
/// sorğu getsə, cavabı da oxunardı. Ünvan DNS-dən sonra, socket açılarkən yoxlanır — DNS rebinding və yönləndirmə də
/// keçmir. <c>Webhooks:AllowPrivateNetworks</c> (default: yalnız Development) lokal echo endpoint-i üçündür.
/// </summary>
public static class OutboundAddressPolicy
{
    public const string AllowPrivateNetworksKey = "Webhooks:AllowPrivateNetworks";

    public static bool AllowsPrivateNetworks(IConfiguration configuration, IHostEnvironment environment)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        ArgumentNullException.ThrowIfNull(environment);
        return configuration.GetValue<bool?>(AllowPrivateNetworksKey) ?? environment.IsDevelopment();
    }

    /// <summary>İctimai internet ünvanıdırmı (loopback, özəl, link-local, CGNAT, multicast, sənədləşdirmə və ehtiyat bloklar deyil).</summary>
    public static bool IsPublic(IPAddress address)
    {
        ArgumentNullException.ThrowIfNull(address);
        if (address.IsIPv4MappedToIPv6)
        {
            address = address.MapToIPv4();
        }

        if (IPAddress.IsLoopback(address) || address.Equals(IPAddress.Any) || address.Equals(IPAddress.IPv6Any) || address.Equals(IPAddress.Broadcast))
        {
            return false;
        }

        if (address.AddressFamily == AddressFamily.InterNetwork)
        {
            return !BlockedV4.Any(n => n.Contains(address));
        }

        return address.AddressFamily == AddressFamily.InterNetworkV6
            && !address.IsIPv6LinkLocal && !address.IsIPv6SiteLocal && !address.IsIPv6Multicast
            && !BlockedV6.Any(n => n.Contains(address));
    }

    /// <summary>
    /// Yalnız ictimai ünvanlara qoşulan handler: proxy-siz, yönləndirməsiz (yönləndirmə hədəfi yoxlanmadan keçə bilməz).
    /// </summary>
    public static SocketsHttpHandler CreateHandler(bool allowPrivateNetworks) => new()
    {
        UseProxy = false,
        AllowAutoRedirect = false,
        ConnectTimeout = TimeSpan.FromSeconds(5),
        ConnectCallback = async (context, cancellationToken) =>
        {
            var host = context.DnsEndPoint.Host;
            var resolved = IPAddress.TryParse(host, out var literal)
                ? [literal]
                : await Dns.GetHostAddressesAsync(host, cancellationToken).ConfigureAwait(false);
            var allowed = allowPrivateNetworks ? resolved : resolved.Where(IsPublic).ToArray();
            if (allowed.Length == 0)
            {
                throw new HttpRequestException(HttpRequestError.ConnectionError, "Webhook ünvanı ictimai şəbəkədə deyil.");
            }

            var socket = new Socket(SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
            try
            {
                await socket.ConnectAsync(allowed, context.DnsEndPoint.Port, cancellationToken).ConfigureAwait(false);
                return new NetworkStream(socket, ownsSocket: true);
            }
            catch
            {
                socket.Dispose();
                throw;
            }
        },
    };

    private static readonly System.Net.IPNetwork[] BlockedV4 =
    [
        System.Net.IPNetwork.Parse("0.0.0.0/8"),
        System.Net.IPNetwork.Parse("10.0.0.0/8"),
        System.Net.IPNetwork.Parse("100.64.0.0/10"),
        System.Net.IPNetwork.Parse("127.0.0.0/8"),
        System.Net.IPNetwork.Parse("169.254.0.0/16"),
        System.Net.IPNetwork.Parse("172.16.0.0/12"),
        System.Net.IPNetwork.Parse("192.0.0.0/24"),
        System.Net.IPNetwork.Parse("192.0.2.0/24"),
        System.Net.IPNetwork.Parse("192.168.0.0/16"),
        System.Net.IPNetwork.Parse("198.18.0.0/15"),
        System.Net.IPNetwork.Parse("198.51.100.0/24"),
        System.Net.IPNetwork.Parse("203.0.113.0/24"),
        System.Net.IPNetwork.Parse("224.0.0.0/3"),
    ];

    private static readonly System.Net.IPNetwork[] BlockedV6 =
    [
        System.Net.IPNetwork.Parse("64:ff9b::/96"),
        System.Net.IPNetwork.Parse("100::/64"),
        System.Net.IPNetwork.Parse("2001:db8::/32"),
        System.Net.IPNetwork.Parse("fc00::/7"),
    ];
}
