using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Qonaqet.Infrastructure.Integration;
using Qonaqet.Infrastructure.Security;
using Qonaqet.Infrastructure.Web;

namespace Qonaqet.IntegrationTests.Web;

/// <summary>Təhlükəsizlik baxışının düzəlişləri (E20-T01): sirr yoxlaması, API başlıqları, proxy arxasında klient IP-si.</summary>
public sealed class SecurityHardeningTests
{
    // ---------- sirlər ----------

    [Fact]
    public void Guard_accepts_strong_distinct_secrets()
    {
        Assert.Empty(ProductionSecretsGuard.Validate(Config(TestSecrets.Values)));
    }

    [Fact]
    public void Guard_names_missing_short_dev_and_reused_secrets_without_their_values()
    {
        var values = new Dictionary<string, string?>(TestSecrets.Values.ToDictionary(p => p.Key, p => (string?)p.Value))
        {
            ["Jwt:SigningKey"] = null,
            ["Security:FinHashSecret"] = "short",
            ["Security:QrSigningSecret"] = "qonaqet-dev-only-qr-secret-0123456789abcdef",
            ["Security:GiftLinkSealSecret"] = TestSecrets.Values["Security:TokenHashSecret"],
            ["Storage:SecretKey"] = "qonaqet-dev-only",
        };

        var problems = ProductionSecretsGuard.Validate(Config(values));

        Assert.Contains("Jwt:SigningKey verilməyib", problems);
        Assert.Contains(problems, p => p.StartsWith("Security:FinHashSecret 32", StringComparison.Ordinal));
        Assert.Contains("Security:QrSigningSecret dev dəyəridir", problems);
        Assert.Contains("Security:GiftLinkSealSecret və Security:TokenHashSecret eyni açardır", problems);
        Assert.Contains("Storage:SecretKey dev dəyəridir", problems);
        Assert.DoesNotContain(problems, p => p.Contains("short", StringComparison.Ordinal) || p.Contains("0123456789", StringComparison.Ordinal));
    }

    [Theory]
    [InlineData("Production")]
    [InlineData("Staging")]
    public async Task Api_host_refuses_to_start_outside_development_without_secrets(string environment)
    {
        await using var factory = new WebApplicationFactory<Api.Program>().WithWebHostBuilder(b => b.UseEnvironment(environment));

        var error = Assert.Throws<InvalidOperationException>(() => factory.CreateClient());

        Assert.Contains("Jwt:SigningKey verilməyib", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Api_host_starts_in_production_with_secrets()
    {
        await using var factory = new WebApplicationFactory<Api.Program>().WithWebHostBuilder(b => b.UseEnvironment("Production").UseTestSecrets());
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(new Uri("/health/live", UriKind.Relative), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    // ---------- başlıqlar ----------

    [Fact]
    public async Task Api_responses_carry_security_headers()
    {
        await using var factory = new WebApplicationFactory<Api.Program>();
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(new Uri("/__unknown", UriKind.Relative), TestContext.Current.CancellationToken);

        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal("DENY", response.Headers.GetValues("X-Frame-Options").Single());
        Assert.Equal("no-referrer", response.Headers.GetValues("Referrer-Policy").Single());
        Assert.Contains("frame-ancestors 'none'", response.Headers.GetValues("Content-Security-Policy").Single(), StringComparison.Ordinal);
        Assert.True(response.Headers.CacheControl?.NoStore);
    }

    [Fact]
    public async Task Partner_api_responses_carry_security_headers()
    {
        await using var factory = new WebApplicationFactory<Integration.Api.Program>();
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(new Uri("/partner/v1/status", UriKind.Relative), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.True(response.Headers.CacheControl?.NoStore);
    }

    // ---------- proxy arxasında klient IP-si ----------

    [Fact]
    public async Task Forwarded_for_from_a_known_proxy_sets_the_client_ip()
    {
        var ip = await RemoteIpAfterForwarding("10.1.2.3", "198.51.100.66, 203.0.113.7");

        // Sağdan sola: 203.0.113.7 etibarlı şəbəkədə deyil, demək klientdir; soldakı saxta dəyər nəzərə alınmır.
        Assert.Equal(IPAddress.Parse("203.0.113.7"), ip);
    }

    [Fact]
    public async Task Forwarded_for_from_an_unknown_peer_is_ignored()
    {
        var ip = await RemoteIpAfterForwarding("203.0.113.9", "198.51.100.66");

        Assert.Equal(IPAddress.Parse("203.0.113.9"), ip);
    }

    [Fact]
    public async Task Forwarded_for_walks_through_a_chain_of_known_proxies()
    {
        // ingress (10.0.0.2) → landing SSR (10.0.0.5) → API
        var ip = await RemoteIpAfterForwarding("10.0.0.5", "203.0.113.7, 10.0.0.2");

        Assert.Equal(IPAddress.Parse("203.0.113.7"), ip);
    }

    [Fact]
    public void Without_known_networks_forwarding_is_off_and_bad_cidr_fails_fast()
    {
        Assert.False(ReverseProxySupport.IsConfigured(Config(new Dictionary<string, string>())));
        Assert.Throws<InvalidOperationException>(() =>
            ReverseProxySupport.CreateOptions(Config(new Dictionary<string, string> { ["ReverseProxy:KnownNetworks:0"] = "not-a-cidr" })));
    }

    // ---------- webhook SSRF ----------

    [Theory]
    [InlineData("127.0.0.1", false)]
    [InlineData("10.20.30.40", false)]
    [InlineData("172.20.0.5", false)]
    [InlineData("192.168.1.10", false)]
    [InlineData("169.254.169.254", false)]
    [InlineData("100.64.0.1", false)]
    [InlineData("0.0.0.0", false)]
    [InlineData("224.0.0.1", false)]
    [InlineData("::1", false)]
    [InlineData("fd00::1", false)]
    [InlineData("fe80::1", false)]
    [InlineData("::ffff:10.0.0.1", false)]
    [InlineData("8.8.8.8", true)]
    [InlineData("185.12.34.56", true)]
    [InlineData("2a00:1450:4001:80b::200e", true)]
    public void Only_public_addresses_are_webhook_targets(string address, bool expected)
    {
        Assert.Equal(expected, OutboundAddressPolicy.IsPublic(IPAddress.Parse(address)));
    }

    [Fact]
    public async Task Webhook_handler_refuses_to_connect_to_a_private_address()
    {
        using var listener = new System.Net.Sockets.TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        using var blocked = new HttpClient(OutboundAddressPolicy.CreateHandler(allowPrivateNetworks: false));
        using var allowed = new HttpClient(OutboundAddressPolicy.CreateHandler(allowPrivateNetworks: true)) { Timeout = TimeSpan.FromSeconds(2) };
        var ct = TestContext.Current.CancellationToken;

        await Assert.ThrowsAsync<HttpRequestException>(() => blocked.GetAsync(new Uri($"http://127.0.0.1:{port}/"), ct));
        await Assert.ThrowsAsync<HttpRequestException>(() => blocked.GetAsync(new Uri($"http://localhost:{port}/"), ct));

        // İcazə ilə (Development) bağlantı qurulur: dinləyici cavab vermir, ona görə yalnız qəbul olunduğunu yoxlayırıq.
        var pending = allowed.GetAsync(new Uri($"http://127.0.0.1:{port}/"), ct);
        using var accepted = await listener.AcceptTcpClientAsync(ct);
        Assert.True(accepted.Connected);
        await Assert.ThrowsAnyAsync<Exception>(() => pending);
    }

    [Fact]
    public void Private_webhook_targets_are_allowed_only_in_development_by_default()
    {
        var empty = Config(new Dictionary<string, string>());
        Assert.True(OutboundAddressPolicy.AllowsPrivateNetworks(empty, new TestEnvironment("Development")));
        Assert.False(OutboundAddressPolicy.AllowsPrivateNetworks(empty, new TestEnvironment("Production")));
        Assert.False(OutboundAddressPolicy.AllowsPrivateNetworks(
            Config(new Dictionary<string, string> { [OutboundAddressPolicy.AllowPrivateNetworksKey] = "false" }), new TestEnvironment("Development")));
    }

    private sealed class TestEnvironment(string name) : Microsoft.Extensions.Hosting.IHostEnvironment
    {
        public string EnvironmentName { get; set; } = name;

        public string ApplicationName { get; set; } = "test";

        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;

        public Microsoft.Extensions.FileProviders.IFileProvider ContentRootFileProvider { get; set; } = new Microsoft.Extensions.FileProviders.NullFileProvider();
    }

    private static async Task<IPAddress?> RemoteIpAfterForwarding(string peer, string forwardedFor)
    {
        var options = ReverseProxySupport.CreateOptions(Config(new Dictionary<string, string> { ["ReverseProxy:KnownNetworks:0"] = "10.0.0.0/8" }));
        IPAddress? seen = null;
        var middleware = new ForwardedHeadersMiddleware(
            context =>
            {
                seen = context.Connection.RemoteIpAddress;
                return Task.CompletedTask;
            },
            NullLoggerFactory.Instance,
            Options.Create(options));
        var context = new DefaultHttpContext();
        context.Connection.RemoteIpAddress = IPAddress.Parse(peer);
        context.Request.Headers["X-Forwarded-For"] = forwardedFor;

        await middleware.Invoke(context);
        return seen;
    }

    private static IConfiguration Config<TValue>(IEnumerable<KeyValuePair<string, TValue>> values) =>
        new ConfigurationBuilder()
            .AddInMemoryCollection(values.Select(p => new KeyValuePair<string, string?>(p.Key, p.Value?.ToString())))
            .Build();
}
