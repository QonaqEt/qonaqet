using System.Globalization;
using System.Net;
using Qonaqet.IntegrationTests.Gifts;
using Qonaqet.IntegrationTests.Identity;
using Qonaqet.IntegrationTests.Payments;
using Qonaqet.SharedKernel;
using static Qonaqet.IntegrationTests.Social.SocialTestData;

namespace Qonaqet.IntegrationTests.Businesses;

/// <summary>Biznes hesabatı və CSV (E17-T05): <c>GET business/{id}/report</c>, <c>GET business/{id}/export.csv</c>.</summary>
[Collection(PaymentsCollection.Name)]
public sealed class BusinessReportTests(PaymentsFixture fixture)
{
    [Fact]
    public async Task Owner_sees_sales_redemptions_by_source_and_commission_without_personal_data()
    {
        fixture.SkipIfUnavailable();
        await using var host = await fixture.HostAsync();
        var shop = await GiftTestData.ShopAsync(host, "rep");
        var sender = await host.LoginAsync("rep-sender@example.az");
        var (_, token) = await GiftTestData.DeliveredAsync(host, sender, GiftTestData.Voucher(shop, 50_00, email: "rep-ana@example.az"));
        var codes = await GiftRedemptionTests.CodesAsync(host, token);
        await GiftRedemptionTests.RedeemOkAsync(host, shop, codes.Short, new { amountQepik = 20_00 });

        var tea = Id(await DailyAsync(host, shop.Shop, await CategoryAsync(host, "everyone")));
        var guest = await host.LoginAsync("rep-guest@example.az");
        var claim = await ClaimOkAsync(host, guest, tea);
        using (var redeem = await host.SendAsync(
            HttpMethod.Post, $"/api/v1/business/{shop.Id}/redeem", Access(shop.Shop.Staff), new { code = claim.GetProperty("codes").GetProperty("qrPayload").GetString() }))
        {
            Assert.True(redeem.IsSuccessStatusCode, await redeem.Content.ReadAsStringAsync(Ct));
        }

        await PaymentTestData.DeliverAsync(host, PaymentTestData.Ledger());

        var today = BakuTime.ToBakuDate(host.Clock.UtcNow);
        var range = $"from={Day(today.AddDays(-1))}&to={Day(today)}";
        using var response = await host.GetAsync($"/api/v1/business/{shop.Id}/report?{range}", Access(shop.Shop.Owner));
        var text = await response.Content.ReadAsStringAsync(Ct);
        Assert.True(response.StatusCode == HttpStatusCode.OK, text);
        var body = await host.JsonAsync(response);

        Assert.Equal((1, 50_00L), (body.GetProperty("giftsSoldCount").GetInt32(), body.GetProperty("giftsSoldQepik").GetInt64()));
        Assert.Equal((2, 20_00L), (body.GetProperty("redemptionCount").GetInt32(), body.GetProperty("redeemedQepik").GetInt64()));
        var bySource = body.GetProperty("bySource").EnumerateArray()
            .ToDictionary(t => t.GetProperty("source").GetString()!, t => (t.GetProperty("count").GetInt32(), t.GetProperty("valueQepik").GetInt64()));
        Assert.Equal(new Dictionary<string, (int, long)> { ["Gift"] = (1, 20_00), ["BusinessDaily"] = (1, 0) }, bySource);
        Assert.Equal(20_00, body.GetProperty("creditedQepik").GetInt64());
        Assert.Equal(1_40, body.GetProperty("commissionQepik").GetInt64());
        Assert.Equal(20_00 - 1_40, body.GetProperty("balanceQepik").GetInt64());
        var days = body.GetProperty("days").EnumerateArray().ToList();
        Assert.Equal([Day(today.AddDays(-1)), Day(today)], days.Select(d => d.GetProperty("date").GetString()));
        Assert.Equal(0, days[0].GetProperty("redemptionCount").GetInt32());
        Assert.Equal(2, days[1].GetProperty("redemptionCount").GetInt32());
        Assert.Equal(1_40, days[1].GetProperty("commissionQepik").GetInt64());
        Assert.False(body.GetProperty("truncated").GetBoolean());

        using (var csv = await host.GetAsync($"/api/v1/business/{shop.Id}/export.csv?{range}", Access(shop.Shop.Owner)))
        {
            Assert.Equal(HttpStatusCode.OK, csv.StatusCode);
            Assert.Equal("text/csv", csv.Content.Headers.ContentType?.MediaType);
            var lines = (await csv.Content.ReadAsStringAsync(Ct)).TrimStart('﻿').Split("\r\n", StringSplitOptions.RemoveEmptyEntries);
            Assert.StartsWith("Tarix,Satılan hədiyyə (say),Satılan hədiyyə (AZN),Təhvil (say),Təhvil (AZN),Hədiyyə (say)", lines[0], StringComparison.Ordinal);
            Assert.Equal(4, lines.Length);
            Assert.StartsWith($"{today:dd.MM.yyyy},1,50.00,2,20.00,1,0,0,0,1,0,1.40", lines[2], StringComparison.Ordinal);
            Assert.StartsWith("Cəmi,1,50.00,2,20.00", lines[3], StringComparison.Ordinal);
            text += await csv.Content.ReadAsStringAsync(Ct);
        }

        foreach (var secret in new[] { "rep-sender", "rep-ana", "rep-guest", "Ana", UserId(sender), UserId(guest) })
        {
            Assert.DoesNotContain(secret, text, StringComparison.OrdinalIgnoreCase);
        }
    }

    [Fact]
    public async Task Report_is_owner_only_and_range_is_limited()
    {
        fixture.SkipIfUnavailable();
        await using var host = await fixture.HostAsync();
        var shop = await GiftTestData.ShopAsync(host, "repacl");
        var today = BakuTime.ToBakuDate(host.Clock.UtcNow);

        using (var staff = await host.GetAsync($"/api/v1/business/{shop.Id}/report?from={Day(today)}&to={Day(today)}", Access(shop.Shop.Staff)))
        {
            Assert.Equal(HttpStatusCode.Forbidden, staff.StatusCode);
        }

        foreach (var (from, to) in new[] { (today, today.AddDays(-1)), (today.AddDays(-92), today) })
        {
            using var invalid = await host.GetAsync($"/api/v1/business/{shop.Id}/report?from={Day(from)}&to={Day(to)}", Access(shop.Shop.Owner));
            Assert.Equal("range_invalid", (await host.JsonAsync(invalid)).GetProperty("code").GetString());
        }

        using var quarter = await host.GetAsync($"/api/v1/business/{shop.Id}/report?from={Day(today.AddDays(-91))}&to={Day(today)}", Access(shop.Shop.Owner));
        Assert.Equal(92, (await host.JsonAsync(quarter)).GetProperty("days").GetArrayLength());
    }

    private static string Day(DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
}
