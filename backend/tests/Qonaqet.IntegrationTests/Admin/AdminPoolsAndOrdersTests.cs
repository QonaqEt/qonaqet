using System.Net;
using Qonaqet.Domain.Ledger;
using Qonaqet.IntegrationTests.Corporate;
using Qonaqet.IntegrationTests.Donations;
using Qonaqet.IntegrationTests.Payments;
using Qonaqet.IntegrationTests.Social;
using static Qonaqet.IntegrationTests.Payments.PaymentTestData;

namespace Qonaqet.IntegrationTests.Admin;

/// <summary>Admin: korporativ sifarişlərin siyahısı, hovuzlar və bank köçürməsi ilə əl ilə depozit (E18-T04).</summary>
[Collection(PaymentsCollection.Name)]
public sealed class AdminPoolsAndOrdersTests(PaymentsFixture fixture)
{
    [Fact]
    public async Task Admin_lists_orders_awaiting_bank_transfer_and_deposits_to_a_pool_once()
    {
        fixture.SkipIfUnavailable();
        await using var host = await fixture.HostAsync(configure: CorporateTestData.Services);
        var setup = await CorporateTestData.CorporateAsync(host, "apool", name: "Kapital");
        var admin = Access(setup.Admin);

        // Bank köçürməsini gözləyən sifariş admin siyahısında şirkətin adı ilə görünür.
        var orderId = await CorporatePaymentTests.ReadyOrderAsync(host, setup, recipients: 2, expiryAction: "DonateToPool");
        using (await PostIdempotentAsync(host, $"/api/v1/corporate/orders/{orderId}/pay", Access(setup.Hr), new { method = "BankTransfer" }))
        {
        }

        using (var list = await host.GetAsync("/api/v1/admin/corporate-orders?status=AwaitingPayment", admin))
        {
            var body = await host.JsonAsync(list);
            var item = Assert.Single(body.GetProperty("items").EnumerateArray());
            Assert.Equal("Kapital", item.GetProperty("corporateName").GetString());
            Assert.Equal(orderId, item.GetProperty("order").GetProperty("id").GetString());
            Assert.Equal("BankTransfer", item.GetProperty("order").GetProperty("paymentMethod").GetString());
        }

        using (var byHr = await host.GetAsync("/api/v1/admin/corporate-orders", Access(setup.Hr)))
        {
            Assert.Equal(HttpStatusCode.Forbidden, byHr.StatusCode);
        }

        // Əl ilə depozit: hovuz balansı, ledger (PoolDeposit) və təkrar sorğuda eyni cavab.
        var category = await SocialTestData.CategoryAsync(host, "student");
        var pool = await PoolDonationTests.DefaultPoolAsync(host, category);
        var poolId = pool["_id"].AsGuid;
        var before = pool["balanceQepik"].ToInt64();
        var key = Guid.NewGuid().ToString();
        var body1 = new { amountQepik = 1_500_00, bankReference = "KAPITAL-CSR-7", corporateId = setup.CorporateId, donorDisplay = "Named", donorName = "Kapital" };
        string donationId;
        using (var deposit = await PostIdempotentAsync(host, $"/api/v1/admin/pools/{poolId}/deposits", admin, body1, key))
        {
            Assert.True(deposit.StatusCode == HttpStatusCode.Created, await deposit.Content.ReadAsStringAsync(Ct));
            donationId = (await host.JsonAsync(deposit)).GetProperty("donationId").GetString()!;
        }

        using (var replay = await PostIdempotentAsync(host, $"/api/v1/admin/pools/{poolId}/deposits", admin, body1, key))
        {
            Assert.Equal(donationId, (await host.JsonAsync(replay)).GetProperty("donationId").GetString());
        }

        Assert.Equal(before + 1_500_00, (await PoolDonationTests.DefaultPoolAsync(host, category))["balanceQepik"].ToInt64());
        Assert.Equal(1, await DeliverAsync(host, Ledger()));
        Assert.Equal(0, await DeliverAsync(host, Ledger()));
        Assert.Equal(before + 1_500_00, await LedgerTests.BalanceAsync(host, LedgerAccount.Pool(poolId)));

        using (var pools = await host.GetAsync("/api/v1/admin/pools", admin))
        {
            var row = (await host.JsonAsync(pools)).EnumerateArray().Single(p => p.GetProperty("id").GetString() == poolId.ToString());
            Assert.Equal(before + 1_500_00, row.GetProperty("availableQepik").GetInt64());
            Assert.Equal(before + 1_500_00, row.GetProperty("ledgerQepik").GetInt64());
            Assert.Equal(0, row.GetProperty("differenceQepik").GetInt64());
            Assert.Equal("Tələbələr", row.GetProperty("categoryName").GetString());
        }

        // Adlı göstərim adsız, məbləğ sıfır: doğrulama xətası; hovuz tapılmır: 404.
        using (var invalid = await PostIdempotentAsync(host, $"/api/v1/admin/pools/{poolId}/deposits", admin,
            new { amountQepik = 0, bankReference = "", donorDisplay = "Named" }))
        {
            Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
        }

        using (var missing = await PostIdempotentAsync(host, $"/api/v1/admin/pools/{Guid.NewGuid()}/deposits", admin,
            new { amountQepik = 100, bankReference = "X", donorDisplay = "Anonymous" }))
        {
            Assert.Equal("pool_not_found", (await host.JsonAsync(missing)).GetProperty("code").GetString());
        }
    }
}
