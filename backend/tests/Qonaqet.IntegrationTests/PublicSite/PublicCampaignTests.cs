using System.Net;
using Qonaqet.IntegrationTests.Donations;
using Qonaqet.IntegrationTests.Identity;
using Qonaqet.IntegrationTests.Payments;
using Qonaqet.IntegrationTests.Social;
using static Qonaqet.IntegrationTests.Payments.PaymentTestData;

namespace Qonaqet.IntegrationTests.PublicSite;

/// <summary><c>GET public/campaigns/{slug}</c> (E19-T08): anonim, qaralama görünmür, bitmiş arxiv kimi, həssas kateqoriyanın adı yoxdur.</summary>
[Collection(PaymentsCollection.Name)]
public sealed class PublicCampaignTests(PaymentsFixture fixture)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Public_campaign_is_anonymous_hides_drafts_and_sensitive_category_names_and_shows_ended_as_archive()
    {
        fixture.SkipIfUnavailable();
        await using var host = await fixture.HostAsync();
        var admin = Access(await RolesTests.LoginAsAdminAsync(host, "pubcamp-admin@example.az"));
        var everyone = await SocialTestData.CategoryAsync(host, "everyone");
        var sensitive = await SocialTestData.CategoryAsync(host, "veteran-family");
        var now = host.Clock.UtcNow;
        await CampaignTests.CreateActiveAsync(host, admin, everyone, "acik-kampaniya", now.AddHours(-1), now.AddDays(3));
        await CampaignTests.CreateActiveAsync(host, admin, sensitive, "hessas-kampaniya", now.AddHours(-1), now.AddDays(3));
        await CampaignTests.CreateActiveAsync(host, admin, everyone, "bitecek-kampaniya", now.AddHours(-1), now.AddDays(1));

        using (var open = await host.GetAsync("/api/v1/public/campaigns/acik-kampaniya", null))
        {
            Assert.Equal(HttpStatusCode.OK, open.StatusCode);
            var json = await host.JsonAsync(open);
            Assert.Equal("Kampaniya", json.GetProperty("title").GetString());
            Assert.False(string.IsNullOrEmpty(json.GetProperty("categoryName").GetString()));
            Assert.Equal(100_00, json.GetProperty("goalQepik").GetInt64());
            Assert.False(json.GetProperty("isEnded").GetBoolean());
        }

        using (var hidden = await host.GetAsync("/api/v1/public/campaigns/hessas-kampaniya", null))
        {
            Assert.Equal(HttpStatusCode.OK, hidden.StatusCode);
            Assert.Equal(System.Text.Json.JsonValueKind.Null, (await host.JsonAsync(hidden)).GetProperty("categoryName").ValueKind);
        }

        // Seed şablonu (Draft) və mövcud olmayan slug: 404.
        foreach (var slug in new[] { "novruz", "bele-kampaniya-yoxdur", "X" })
        {
            using var missing = await host.GetAsync($"/api/v1/public/campaigns/{slug}", null);
            Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
            Assert.Contains("campaign_not_found", await missing.Content.ReadAsStringAsync(Ct), StringComparison.Ordinal);
        }

        host.Clock.UtcNow = now.AddDays(2);
        using var ended = await host.GetAsync("/api/v1/public/campaigns/bitecek-kampaniya", null);
        Assert.Equal(HttpStatusCode.OK, ended.StatusCode);
        Assert.True((await host.JsonAsync(ended)).GetProperty("isEnded").GetBoolean());
    }
}
