using System.Globalization;
using System.Net;
using Qonaqet.IntegrationTests.Identity;
using Qonaqet.IntegrationTests.Persistence.Mongo;
using Qonaqet.SharedKernel;
using static Qonaqet.IntegrationTests.Social.SocialTestData;

namespace Qonaqet.IntegrationTests.Social;

/// <summary>Bugünkü təhvillər və sürətli statistika (E16-T04): <c>GET business/{id}/redemptions</c>.</summary>
[Collection(MongoCollection.Name)]
public sealed class BusinessRedemptionsTests(MongoFixture mongo)
{
    [Fact]
    public async Task Staff_sees_todays_redemptions_grouped_by_source_without_personal_data()
    {
        mongo.SkipIfUnavailable();
        await using var host = new ApiTestHost(mongo);
        var shop = await ShopAsync(host, "today");
        var everyone = await CategoryAsync(host, "everyone");
        var tea = Id(await DailyAsync(host, shop, everyone, quota: 5));
        var coffee = Id(await SuspendedAsync(host, shop, everyone, quantity: 3, display: "Named", donorName: "Leyla"));
        var first = await host.LoginAsync("today-guest1@example.az");
        var second = await host.LoginAsync("today-guest2@example.az");
        var third = await host.LoginAsync("today-guest3@example.az");

        // İki təhvili işçi, birini sahib edir.
        foreach (var (guest, offer, redeemer) in new[] { (first, tea, shop.Staff), (second, coffee, shop.Staff), (third, tea, shop.Owner) })
        {
            var claim = await ClaimOkAsync(host, guest, offer);
            using var redeem = await host.SendAsync(
                HttpMethod.Post, $"/api/v1/business/{shop.BusinessId}/redeem", Access(redeemer),
                new { code = claim.GetProperty("codes").GetProperty("qrPayload").GetString() });
            Assert.True(redeem.IsSuccessStatusCode, await redeem.Content.ReadAsStringAsync(Ct));
        }

        using var response = await host.GetAsync($"/api/v1/business/{shop.BusinessId}/redemptions", Access(shop.Staff));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var text = await response.Content.ReadAsStringAsync(Ct);
        var body = await host.JsonAsync(response);

        Assert.Equal(BakuTime.ToBakuDate(host.Clock.UtcNow).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), body.GetProperty("date").GetString());
        Assert.Equal(3, body.GetProperty("count").GetInt32());
        Assert.Equal(0, body.GetProperty("valueQepik").GetInt64());
        Assert.False(body.GetProperty("truncated").GetBoolean());
        var totals = body.GetProperty("totals").EnumerateArray()
            .ToDictionary(t => t.GetProperty("source").GetString()!, t => t.GetProperty("count").GetInt32());
        Assert.Equal(new Dictionary<string, int> { ["BusinessDaily"] = 2, ["Suspended"] = 1 }, totals);

        var items = body.GetProperty("items").EnumerateArray().ToList();
        Assert.Equal(3, items.Count);
        Assert.Equal(2, items.Count(i => i.GetProperty("byMe").GetBoolean()));
        Assert.Contains(items, i => i.GetProperty("title").GetString() == "Kofe" && i.GetProperty("source").GetString() == "Suspended");

        foreach (var secret in new[] { "today-guest", "Leyla", UserId(first), UserId(second), UserId(third), everyone })
        {
            Assert.DoesNotContain(secret, text, StringComparison.OrdinalIgnoreCase);
        }

        // Başqa gün boşdur; üzv olmayan görmür.
        var yesterday = BakuTime.ToBakuDate(host.Clock.UtcNow).AddDays(-1).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        using (var other = await host.GetAsync($"/api/v1/business/{shop.BusinessId}/redemptions?date={yesterday}", Access(shop.Staff)))
        {
            var day = await host.JsonAsync(other);
            Assert.Equal(0, day.GetProperty("count").GetInt32());
            Assert.Empty(day.GetProperty("items").EnumerateArray());
        }

        using var outsider = await host.GetAsync($"/api/v1/business/{shop.BusinessId}/redemptions", Access(first));
        Assert.Equal(HttpStatusCode.Forbidden, outsider.StatusCode);
    }

    [Fact]
    public async Task Staff_reverses_own_claim_redemption_within_15_minutes_only_once()
    {
        mongo.SkipIfUnavailable();
        await using var host = new ApiTestHost(mongo);
        var shop = await ShopAsync(host, "rev");
        var everyone = await CategoryAsync(host, "everyone");
        var tea = Id(await DailyAsync(host, shop, everyone, quota: 5));
        var guest = await host.LoginAsync("rev-guest@example.az");
        var claim = await ClaimOkAsync(host, guest, tea);
        var claimId = claim.GetProperty("id").GetString();
        using (var redeem = await host.SendAsync(
            HttpMethod.Post, $"/api/v1/business/{shop.BusinessId}/redeem", Access(shop.Staff),
            new { code = claim.GetProperty("codes").GetProperty("qrPayload").GetString() }))
        {
            Assert.True(redeem.IsSuccessStatusCode, await redeem.Content.ReadAsStringAsync(Ct));
        }

        // Sahib işçinin təhvilini geri ala bilməz (yalnız təhvili edən).
        using (var foreign = await host.SendAsync(HttpMethod.Post, $"/api/v1/business/{shop.BusinessId}/redemptions/{claimId}/reverse", Access(shop.Owner), null))
        {
            Assert.Equal(HttpStatusCode.NotFound, foreign.StatusCode);
        }

        using (var reverse = await host.SendAsync(HttpMethod.Post, $"/api/v1/business/{shop.BusinessId}/redemptions/{claimId}/reverse", Access(shop.Staff), null))
        {
            var body = await host.JsonAsync(reverse);
            Assert.True(reverse.IsSuccessStatusCode, body.GetRawText());
            Assert.Equal("Reserved", body.GetProperty("redemption").GetProperty("status").GetString());
        }

        using (var again = await host.SendAsync(HttpMethod.Post, $"/api/v1/business/{shop.BusinessId}/redemptions/{claimId}/reverse", Access(shop.Staff), null))
        {
            Assert.Equal("already_reversed", (await host.JsonAsync(again)).GetProperty("code").GetString());
        }

        using (var outsider = await host.SendAsync(HttpMethod.Post, $"/api/v1/business/{shop.BusinessId}/redemptions/{claimId}/reverse", Access(guest), null))
        {
            Assert.Equal(HttpStatusCode.Forbidden, outsider.StatusCode);
        }

        // Geri alınan claim günün təhvillərindən çıxır.
        using (var day = await host.GetAsync($"/api/v1/business/{shop.BusinessId}/redemptions", Access(shop.Staff)))
        {
            Assert.Empty((await host.JsonAsync(day)).GetProperty("items").EnumerateArray());
        }

        // 15 dəqiqədən sonra geri alma yoxdur.
        var late = await ClaimOkAsync(host, await host.LoginAsync("rev-guest2@example.az"), tea);
        using (var redeem = await host.SendAsync(
            HttpMethod.Post, $"/api/v1/business/{shop.BusinessId}/redeem", Access(shop.Staff),
            new { code = late.GetProperty("codes").GetProperty("qrPayload").GetString() }))
        {
            Assert.True(redeem.IsSuccessStatusCode, await redeem.Content.ReadAsStringAsync(Ct));
        }

        host.Clock.UtcNow = host.Clock.UtcNow.AddMinutes(16);
        using var expired = await host.SendAsync(
            HttpMethod.Post, $"/api/v1/business/{shop.BusinessId}/redemptions/{late.GetProperty("id").GetString()}/reverse", Access(shop.Staff), null);
        Assert.Equal("reverse_window_passed", (await host.JsonAsync(expired)).GetProperty("code").GetString());
    }
}
