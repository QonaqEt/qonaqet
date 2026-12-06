using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Extensions.DependencyInjection;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Domain.Payments;
using Qonaqet.IntegrationTests.Gifts;
using Qonaqet.IntegrationTests.Identity;
using Qonaqet.IntegrationTests.Payments;
using static Qonaqet.IntegrationTests.Payments.PaymentTestData;

namespace Qonaqet.IntegrationTests.Admin;

/// <summary>
/// Admin dəstəyi (E18-T03): istifadəçi axtarışı, silinmişlər və bərpa (email başqa hesabdadırsa yox); hədiyyə axtarışı (ID, alıcı və göndərən
/// email-i), emailin yeni link ilə yenidən göndərilməsi, qalığın refundu (idempotent, Payriff refund + Refunded).
/// </summary>
[Collection(PaymentsCollection.Name)]
public sealed class AdminSupportTests(PaymentsFixture fixture)
{
    [Fact]
    public async Task Admin_searches_users_includes_deleted_and_restores_only_when_the_email_is_free()
    {
        fixture.SkipIfUnavailable();
        await using var host = await fixture.HostAsync();
        var admin = await RolesTests.LoginAsAdminAsync(host, "asup-admin@example.az");
        var leyla = await host.LoginAsync("asup-leyla@example.az");
        var kamal = await host.LoginAsync("asup-kamal@example.az");
        await DeleteMeAsync(host, leyla);
        await DeleteMeAsync(host, kamal);
        var kamalAgain = await host.LoginAsync("asup-kamal@example.az");

        using (var forbidden = await host.GetAsync("/api/v1/admin/users", RolesTests.Access(kamalAgain)))
        {
            Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);
        }

        var active = await ListAsync(host, admin, "/api/v1/admin/users?query=ASUP-");
        Assert.Equal(["asup-admin@example.az", "asup-kamal@example.az"], Emails(active).Order());

        var all = await ListAsync(host, admin, "/api/v1/admin/users?query=asup-&includeDeleted=true");
        Assert.Equal(4, all.GetProperty("total").GetInt64());
        var deletedLeyla = all.GetProperty("items").EnumerateArray().Single(u => u.GetProperty("email").GetString() == "asup-leyla@example.az");
        Assert.True(deletedLeyla.GetProperty("isDeleted").GetBoolean());

        var leylaId = leyla.GetProperty("userId").GetString();
        using (var restore = await host.SendAsync(HttpMethod.Post, $"/api/v1/admin/users/{leylaId}/restore", RolesTests.Access(admin), new { }))
        {
            Assert.Equal(HttpStatusCode.OK, restore.StatusCode);
            Assert.False((await host.JsonAsync(restore)).GetProperty("isDeleted").GetBoolean());
        }

        Assert.Equal("user_not_deleted", await CodeAsync(host.SendAsync(HttpMethod.Post, $"/api/v1/admin/users/{leylaId}/restore", RolesTests.Access(admin), new { })));
        var restoredLogin = await host.LoginAsync("asup-leyla@example.az");
        Assert.Equal(leylaId, restoredLogin.GetProperty("userId").GetString());

        // Köhnə Kamal hesabının email-i artıq yeni hesabdadır.
        var oldKamal = kamal.GetProperty("userId").GetString();
        Assert.Equal("email_taken", await CodeAsync(host.SendAsync(HttpMethod.Post, $"/api/v1/admin/users/{oldKamal}/restore", RolesTests.Access(admin), new { })));
        using var byId = await host.GetAsync($"/api/v1/admin/users/{oldKamal}", RolesTests.Access(admin));
        Assert.True((await host.JsonAsync(byId)).GetProperty("isDeleted").GetBoolean());
    }

    [Fact]
    public async Task Admin_finds_a_gift_resends_its_email_with_a_new_link_and_refunds_the_remainder_once()
    {
        fixture.SkipIfUnavailable();
        var emails = new RecordingEmailQueue();
        await using var host = await fixture.HostAsync(configure: s => s.AddSingleton<IEmailQueue>(emails));
        var admin = await RolesTests.LoginAsAdminAsync(host, "agift-root@example.az");
        var shop = await GiftTestData.ShopAsync(host, "agift");
        var sender = await host.LoginAsync("agift-sender@example.az");
        var started = await GiftTestData.CreateAsync(host, sender, GiftTestData.Voucher(shop, 30_00, email: "agift-ana@example.az"));
        var giftId = started.GetProperty("giftId").GetString()!;
        var paymentId = PaymentId.From(Guid.Parse(started.GetProperty("paymentId").GetString()!));
        await GiftTestData.PayAsync(host, started);
        var oldToken = await GiftTestData.TokenAsync(host, sender, giftId);
        await GiftTestData.DeliverNowAsync(host, giftId);

        using (var forbidden = await host.GetAsync("/api/v1/admin/gifts", RolesTests.Access(sender)))
        {
            Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);
        }

        foreach (var query in new[] { giftId, "agift-ana@example.az", "AGIFT-SENDER@example.az" })
        {
            var found = await ListAsync(host, admin, $"/api/v1/admin/gifts?query={Uri.EscapeDataString(query)}");
            var gift = Assert.Single(found.GetProperty("items").EnumerateArray());
            Assert.Equal(giftId, gift.GetProperty("id").GetString());
            Assert.Equal("agift-sender@example.az", gift.GetProperty("senderEmail").GetString());
            Assert.True(gift.GetProperty("canResendEmail").GetBoolean());
            Assert.True(gift.GetProperty("canRefund").GetBoolean());
            Assert.False(gift.TryGetProperty("linkTokenHash", out _));
        }

        Assert.Empty((await ListAsync(host, admin, "/api/v1/admin/gifts?query=nobody%40example.az")).GetProperty("items").EnumerateArray());

        // Yenidən göndərmə: yeni link emaillə gedir, köhnə link artıq işləmir.
        using (var resend = await host.SendAsync(HttpMethod.Post, $"/api/v1/admin/gifts/{giftId}/resend-email", RolesTests.Access(admin), new { }))
        {
            Assert.Equal(HttpStatusCode.OK, resend.StatusCode);
        }

        var email = Assert.Single(emails.Of("gift-delivered"));
        Assert.Equal("agift-ana@example.az", email.To);
        var newToken = Regex.Match(email.TextBody, @"/g/(?<t>[A-Za-z0-9_-]{43})").Groups["t"].Value;
        Assert.NotEqual(oldToken, newToken);
        using (var stale = await host.GetAsync($"/api/v1/public/gifts/{oldToken}", null))
        {
            Assert.Equal(HttpStatusCode.NotFound, stale.StatusCode);
        }

        using (var fresh = await host.GetAsync($"/api/v1/public/gifts/{newToken}", null))
        {
            Assert.Equal(HttpStatusCode.OK, fresh.StatusCode);
        }

        // Refund: Idempotency-Key məcburidir; qalıq qaytarılır, hədiyyə Refunded olur, təkrar sorğu ikinci refund etmir.
        using (var noKey = await host.SendAsync(HttpMethod.Post, $"/api/v1/admin/gifts/{giftId}/refund", RolesTests.Access(admin), new { reason = "Dəstək" }))
        {
            Assert.Equal(HttpStatusCode.BadRequest, noKey.StatusCode);
        }

        var token = Access(admin);
        using (var refund = await PostIdempotentAsync(host, $"/api/v1/admin/gifts/{giftId}/refund", token, new { reason = "Alıcı istifadə edə bilmir" }))
        {
            Assert.Equal(HttpStatusCode.OK, refund.StatusCode);
            var body = await host.JsonAsync(refund);
            Assert.Equal("Refunded", body.GetProperty("status").GetString());
            Assert.Equal((30_00L, 0L), (body.GetProperty("refundedQepik").GetInt64(), body.GetProperty("refundDueQepik").GetInt64()));
            Assert.False(body.GetProperty("canRefund").GetBoolean());
            Assert.False(body.GetProperty("canResendEmail").GetBoolean());
        }

        using (var again = await PostIdempotentAsync(host, $"/api/v1/admin/gifts/{giftId}/refund", token, new { reason = "Təkrar" }))
        {
            Assert.Equal(HttpStatusCode.OK, again.StatusCode);
        }

        var payment = await LoadAsync(host, paymentId);
        Assert.Equal((PaymentStatus.Refunded, 30_00L), (payment.Status, payment.RefundedAmount));
        await using (var scope = host.Services.CreateAsyncScope())
        {
            Assert.Single(await scope.ServiceProvider.GetRequiredService<Application.Abstractions.Persistence.IPaymentRepository>().ListRefundsAsync(paymentId, Ct));
        }

        using (var redeemable = await host.GetAsync($"/api/v1/public/gifts/{newToken}", null))
        {
            Assert.False((await host.JsonAsync(redeemable)).GetProperty("isRedeemable").GetBoolean());
        }

        Assert.Equal("gift_email_not_resendable",
            await CodeAsync(host.SendAsync(HttpMethod.Post, $"/api/v1/admin/gifts/{giftId}/resend-email", RolesTests.Access(admin), new { })));

        // Link-only hədiyyə: email yoxdur.
        var (linkOnly, _) = await GiftTestData.DeliveredAsync(host, sender, GiftTestData.Voucher(shop, 10_00));
        Assert.Equal("gift_email_not_resendable",
            await CodeAsync(host.SendAsync(HttpMethod.Post, $"/api/v1/admin/gifts/{linkOnly}/resend-email", RolesTests.Access(admin), new { })));
        var unpaid = await GiftTestData.CreateAsync(host, sender, GiftTestData.Voucher(shop, 10_00));
        using var unpaidRefund = await PostIdempotentAsync(host, $"/api/v1/admin/gifts/{unpaid.GetProperty("giftId").GetString()}/refund", token, new { reason = "x" });
        Assert.Equal("gift_not_refundable", await GiftTestData.ErrorCodeAsync(unpaidRefund));
    }

    private static async Task DeleteMeAsync(ApiTestHost host, JsonElement user)
    {
        using var delete = await host.SendAsync(HttpMethod.Delete, "/api/v1/me", RolesTests.Access(user));
        delete.EnsureSuccessStatusCode();
    }

    private static async Task<JsonElement> ListAsync(ApiTestHost host, JsonElement admin, string path)
    {
        using var response = await host.GetAsync(path, RolesTests.Access(admin));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await host.JsonAsync(response);
    }

    private static string?[] Emails(JsonElement page) => [.. page.GetProperty("items").EnumerateArray().Select(u => u.GetProperty("email").GetString())];

    private static async Task<string?> CodeAsync(Task<HttpResponseMessage> call)
    {
        using var response = await call;
        return await GiftTestData.ErrorCodeAsync(response);
    }
}
