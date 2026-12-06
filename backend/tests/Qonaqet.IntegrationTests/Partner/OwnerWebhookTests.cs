using System.Net;
using System.Text.Json;
using Qonaqet.Domain.Integration;
using Qonaqet.IntegrationTests.Gifts;
using Qonaqet.IntegrationTests.Identity;
using Qonaqet.IntegrationTests.Payments;
using static Qonaqet.IntegrationTests.Payments.PaymentTestData;

namespace Qonaqet.IntegrationTests.Partner;

/// <summary>
/// Biznes portalı → İnteqrasiyalar (E17-T08): sahib öz client-inin webhook abunələrini idarə edir, çatdırılma və sorğu jurnalını görür.
/// Başqasının client-i görünmür; <c>webhooks</c> scope-u olmayan client-ə abunə yaranmır; sorğu jurnalında token/body yoxdur.
/// </summary>
[Collection(PaymentsCollection.Name)]
public sealed class OwnerWebhookTests(PaymentsFixture fixture)
{
    private const string Path = "/api/v1/business/integrations/clients";

    [Fact]
    public async Task Owner_manages_webhooks_and_sees_delivery_and_request_logs_of_own_client_only()
    {
        fixture.SkipIfUnavailable();
        await using var api = await fixture.HostAsync();
        await using var partner = new PartnerTestHost(api);
        var shop = await GiftTestData.ShopAsync(api, "owh");
        var other = await GiftTestData.ShopAsync(api, "owh-other");
        var owner = Access(shop.Owner);
        var stranger = Access(other.Owner);

        var (id, clientId, secret) = await CreateClientAsync(api, owner, shop.Id, [PartnerScopes.CodesRead, PartnerScopes.Webhooks]);
        var (noHooksId, _, _) = await CreateClientAsync(api, owner, shop.Id, [PartnerScopes.CodesRead]);

        // Abunə: secret bir dəfə; URL və hadisə növləri yoxlanılır; scope-suz client-ə və başqasının client-inə olmaz.
        JsonElement created;
        using (var create = await api.SendAsync(HttpMethod.Post, $"{Path}/{id}/webhooks", owner, new { url = "https://pos.example.az/hooks", eventTypes = new[] { WebhookEventTypes.RedemptionCreated } }))
        {
            created = await api.JsonAsync(create);
            Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        }

        Assert.StartsWith("whsec_", created.GetProperty("secret").GetString(), StringComparison.Ordinal);
        var subscriptionId = created.GetProperty("subscription").GetProperty("id").GetString()!;
        Assert.Equal("webhook_url_invalid", await CodeAsync(api, HttpMethod.Post, $"{Path}/{id}/webhooks", owner, new { url = "http://pos.example.az/hooks", eventTypes = new[] { WebhookEventTypes.RedemptionCreated } }));
        Assert.Equal("webhooks_scope_missing", await CodeAsync(api, HttpMethod.Post, $"{Path}/{noHooksId}/webhooks", owner, new { url = "https://pos.example.az/hooks", eventTypes = new[] { WebhookEventTypes.RedemptionCreated } }));
        Assert.Equal("integration_client_not_found", await CodeAsync(api, HttpMethod.Post, $"{Path}/{id}/webhooks", stranger, new { url = "https://evil.example.az", eventTypes = new[] { WebhookEventTypes.RedemptionCreated } }));
        Assert.Equal("integration_client_not_found", await CodeAsync(api, HttpMethod.Get, $"{Path}/{id}/webhooks", stranger));
        Assert.Equal("integration_client_not_found", await CodeAsync(api, HttpMethod.Get, $"{Path}/{id}/requests", stranger));

        using (var list = await api.SendAsync(HttpMethod.Get, $"{Path}/{id}/webhooks", owner))
        {
            var body = await api.JsonAsync(list);
            var only = Assert.Single(body.EnumerateArray());
            Assert.Equal(subscriptionId, only.GetProperty("id").GetString());
            Assert.False(only.TryGetProperty("secret", out _));
        }

        using (var deliveries = await api.SendAsync(HttpMethod.Get, $"{Path}/{id}/webhooks/deliveries", owner))
        {
            Assert.Equal(0, (await api.JsonAsync(deliveries)).GetProperty("total").GetInt64());
        }

        Assert.Equal("webhook_delivery_not_found", await CodeAsync(api, HttpMethod.Post, $"{Path}/{id}/webhooks/deliveries/{Guid.NewGuid()}/redeliver", owner));

        // Sorğu jurnalı: partnyorun çağırışı marşrut şablonu ilə görünür (kodun özü yox).
        var token = await partner.AccessTokenAsync(clientId, secret);
        using (await partner.SendAsync(HttpMethod.Get, "/partner/v1/codes/QN-SECRET1", token))
        {
        }

        using (var requests = await api.SendAsync(HttpMethod.Get, $"{Path}/{id}/requests", owner))
        {
            var body = await api.JsonAsync(requests);
            Assert.True(requests.IsSuccessStatusCode, body.GetRawText());
            var item = body.GetProperty("items").EnumerateArray().First(i => i.GetProperty("route").GetString()!.Contains("codes", StringComparison.Ordinal));
            Assert.Equal("GET", item.GetProperty("method").GetString());
            Assert.DoesNotContain("QN-SECRET1", body.GetRawText(), StringComparison.Ordinal);
        }

        using (var delete = await api.SendAsync(HttpMethod.Delete, $"{Path}/{id}/webhooks/{subscriptionId}", owner))
        {
            Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        }

        using (var after = await api.SendAsync(HttpMethod.Get, $"{Path}/{id}/webhooks", owner))
        {
            Assert.Empty((await api.JsonAsync(after)).EnumerateArray());
        }
    }

    private static async Task<(string Id, string ClientId, string Secret)> CreateClientAsync(ApiTestHost api, string access, Guid businessId, string[] scopes)
    {
        using var response = await api.SendAsync(HttpMethod.Post, Path, access, new { name = "POS", businessIds = new[] { businessId }, scopes });
        var body = await api.JsonAsync(response);
        Assert.True(response.IsSuccessStatusCode, body.GetRawText());
        var client = body.GetProperty("client");
        return (client.GetProperty("id").GetString()!, client.GetProperty("clientId").GetString()!, body.GetProperty("clientSecret").GetString()!);
    }

    private static async Task<string?> CodeAsync(ApiTestHost api, HttpMethod method, string path, string access, object? body = null)
    {
        using var response = await api.SendAsync(method, path, access, body);
        var json = await api.JsonAsync(response);
        Assert.False(response.IsSuccessStatusCode, json.GetRawText());
        return json.TryGetProperty("code", out var code) ? code.GetString() : json.GetRawText();
    }
}
