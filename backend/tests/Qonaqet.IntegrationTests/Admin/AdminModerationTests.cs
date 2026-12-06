using System.Net;
using Microsoft.Extensions.DependencyInjection;
using Qonaqet.Infrastructure.Messaging.Consumers;
using Qonaqet.Infrastructure.Persistence.Postgres;
using Qonaqet.Infrastructure.Persistence.Postgres.Records;
using Qonaqet.IntegrationTests.Identity;
using Qonaqet.IntegrationTests.Payments;
using Qonaqet.IntegrationTests.Businesses;
using static Qonaqet.IntegrationTests.Payments.PaymentTestData;

namespace Qonaqet.IntegrationTests.Admin;

/// <summary>Admin (E18-T05): şikayət moderasiyası, audit log, fon işləri, ödəniş/refund siyahıları.</summary>
[Collection(PaymentsCollection.Name)]
public sealed class AdminModerationTests(PaymentsFixture fixture)
{
    [Fact]
    public async Task Admin_reviews_a_report_once_and_the_decision_is_audited()
    {
        fixture.SkipIfUnavailable();
        await using var host = await fixture.HostAsync();
        var owner = await host.LoginAsync("amod-owner@example.az");
        var businessId = (await BusinessTestData.ApplyAsync(host, owner, BusinessTestData.ApplicationBody(voen: "4444444441"))).GetProperty("id").GetString()!;
        var reporter = await host.LoginAsync("amod-reporter@example.az");
        using (var created = await host.SendAsync(HttpMethod.Post, "/api/v1/reports", Access(reporter),
            new { targetType = "Business", targetId = businessId, reason = "Kodu qəbul etmədilər." }))
        {
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        }

        var admin = Access(await RolesTests.LoginAsAdminAsync(host, "amod-root@example.az"));
        string reportId;
        using (var open = await host.GetAsync("/api/v1/admin/reports?status=Open", admin))
        {
            var item = Assert.Single((await host.JsonAsync(open)).GetProperty("items").EnumerateArray());
            Assert.Equal("amod-reporter@example.az", item.GetProperty("reporterEmail").GetString());
            Assert.Equal("Business", item.GetProperty("targetType").GetString());
            Assert.False(string.IsNullOrEmpty(item.GetProperty("targetName").GetString()));
            reportId = item.GetProperty("id").GetString()!;
        }

        using (var byUser = await host.GetAsync("/api/v1/admin/reports", Access(reporter)))
        {
            Assert.Equal(HttpStatusCode.Forbidden, byUser.StatusCode);
        }

        using (var resolve = await host.SendAsync(HttpMethod.Post, $"/api/v1/admin/reports/{reportId}/resolve", admin, new { note = "Biznesə xəbərdarlıq edildi." }))
        {
            Assert.True(resolve.IsSuccessStatusCode, await resolve.Content.ReadAsStringAsync(Ct));
            var body = await host.JsonAsync(resolve);
            Assert.Equal("Resolved", body.GetProperty("status").GetString());
            Assert.Equal("Biznesə xəbərdarlıq edildi.", body.GetProperty("reviewNote").GetString());
        }

        using (var again = await host.SendAsync(HttpMethod.Post, $"/api/v1/admin/reports/{reportId}/dismiss", admin, new { note = (string?)null }))
        {
            Assert.Equal("report_already_reviewed", (await host.JsonAsync(again)).GetProperty("code").GetString());
        }

        using (var resolved = await host.GetAsync("/api/v1/admin/reports?status=Resolved", admin))
        {
            Assert.Equal(1, (await host.JsonAsync(resolved)).GetProperty("total").GetInt64());
        }

        // Audit: outbox → audit_logs; admin süzgəclə görür.
        await DeliverAsync(host, new AuditRecordedConsumer());
        using (var audit = await host.GetAsync($"/api/v1/admin/audit-logs?entityType=Report&entityId={reportId}", admin))
        {
            var entry = Assert.Single((await host.JsonAsync(audit)).GetProperty("items").EnumerateArray());
            Assert.Equal("ReportResolve", entry.GetProperty("action").GetString());
            Assert.Equal("Biznesə xəbərdarlıq edildi.", entry.GetProperty("data").GetProperty("note").GetString());
        }
    }

    [Fact]
    public async Task Admin_sees_job_runs_and_payment_lists()
    {
        fixture.SkipIfUnavailable();
        await using var host = await fixture.HostAsync();
        var admin = Access(await RolesTests.LoginAsAdminAsync(host, "ajobs-root@example.az"));
        var now = host.Clock.UtcNow;
        await using (var scope = host.Services.CreateAsyncScope())
        {
            var context = scope.ServiceProvider.GetRequiredService<QonaqetDbContext>();
            context.JobRuns.AddRange(
                new JobRunRecord { Id = Guid.CreateVersion7(), JobName = "test-gift-delivery", Instance = "w1", Status = "Succeeded", StartedAt = now.AddMinutes(-3), FinishedAt = now.AddMinutes(-3), ItemsProcessed = 4 },
                new JobRunRecord { Id = Guid.CreateVersion7(), JobName = "test-gift-delivery", Instance = "w1", Status = "Failed", StartedAt = now.AddMinutes(-1), FinishedAt = now.AddMinutes(-1), Error = "TimeoutException: x" },
                new JobRunRecord { Id = Guid.CreateVersion7(), JobName = "test-gift-delivery", Instance = "w1", Status = "Succeeded", StartedAt = now.AddDays(-2), FinishedAt = now.AddDays(-2) });
            await context.SaveChangesAsync(Ct);
        }

        using (var jobs = await host.GetAsync("/api/v1/admin/jobs", admin))
        {
            var job = (await host.JsonAsync(jobs)).EnumerateArray().Single(j => j.GetProperty("jobName").GetString() == "test-gift-delivery");
            Assert.Equal("Failed", job.GetProperty("lastStatus").GetString());
            Assert.Equal(2, job.GetProperty("runsLast24h").GetInt32());
            Assert.Equal(1, job.GetProperty("failuresLast24h").GetInt32());
        }

        using (var runs = await host.GetAsync("/api/v1/admin/jobs/runs?jobName=test-gift-delivery&status=Failed", admin))
        {
            var run = Assert.Single((await host.JsonAsync(runs)).GetProperty("items").EnumerateArray());
            Assert.Equal("TimeoutException: x", run.GetProperty("error").GetString());
        }

        // Ödənişlər: status süzgəci; refund siyahısı.
        var pending = await StartAsync(host, payer: null, amount: 12_00);
        var paid = await StartAsync(host, payer: null, amount: 30_00);
        await MarkPaidAsync(host, paid.PaymentId);
        using (var list = await host.GetAsync("/api/v1/admin/payments?status=Pending", admin))
        {
            var ids = (await host.JsonAsync(list)).GetProperty("items").EnumerateArray().Select(p => p.GetProperty("payment").GetProperty("id").GetString()).ToList();
            Assert.Contains(pending.PaymentId.Value.ToString(), ids);
            Assert.DoesNotContain(paid.PaymentId.Value.ToString(), ids);
        }

        using (var refund = await RefundAsync(host, admin, paid.PaymentId, 10_00))
        {
            Assert.Equal(HttpStatusCode.Created, refund.StatusCode);
        }

        using (var refunds = await host.GetAsync("/api/v1/admin/payments/refunds", admin))
        {
            var row = Assert.Single((await host.JsonAsync(refunds)).GetProperty("items").EnumerateArray());
            Assert.Equal(paid.PaymentId.Value.ToString(), row.GetProperty("paymentId").GetString());
            Assert.Equal(10_00, row.GetProperty("refund").GetProperty("amountQepik").GetInt64());
        }

        using var balances = await host.GetAsync("/api/v1/admin/integration-clients/balances", admin);
        Assert.Equal(HttpStatusCode.OK, balances.StatusCode);
    }
}
