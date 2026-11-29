using System.Net;
using MongoDB.Bson;
using MongoDB.Driver;
using Qonaqet.IntegrationTests.Identity;
using Qonaqet.IntegrationTests.Persistence.Mongo;
using static Qonaqet.IntegrationTests.Businesses.BusinessTestData;

namespace Qonaqet.IntegrationTests.Moderation;

/// <summary>"Şikayət et" (E15-T10): <c>POST reports</c>.</summary>
[Collection(MongoCollection.Name)]
public sealed class ReportTests(MongoFixture mongo)
{
    [Fact]
    public async Task User_reports_a_business_and_the_report_is_stored_open_without_exposing_anyone()
    {
        mongo.SkipIfUnavailable();
        await using var host = new ApiTestHost(mongo);
        var owner = await host.LoginAsync("report-owner@example.az");
        var businessId = (await ApplyAsync(host, owner, ApplicationBody(voen: "5555555555"))).GetProperty("id").GetString()!;
        var reporter = await host.LoginAsync("reporter@example.az");

        using var created = await host.SendAsync(
            HttpMethod.Post, "/api/v1/reports", Access(reporter), new { targetType = "Business", targetId = businessId, reason = "Hədiyyəni qəbul etmədilər." });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var body = await host.JsonAsync(created);
        Assert.Equal("Open", body.GetProperty("status").GetString());
        Assert.False(body.TryGetProperty("reporterUserId", out _));

        var stored = await host.Database.GetCollection<BsonDocument>("reports").Find(new BsonDocument("isDeleted", false)).SingleAsync(TestContext.Current.CancellationToken);
        Assert.Equal("Hədiyyəni qəbul etmədilər.", stored["reason"].AsString);
    }

    [Fact]
    public async Task Unknown_target_self_report_and_short_reason_are_rejected()
    {
        mongo.SkipIfUnavailable();
        await using var host = new ApiTestHost(mongo);
        var reporter = await host.LoginAsync("reporter2@example.az");

        using var unknown = await host.SendAsync(
            HttpMethod.Post, "/api/v1/reports", Access(reporter), new { targetType = "Business", targetId = Guid.CreateVersion7(), reason = "Pis xidmət idi." });
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);

        using var self = await host.SendAsync(
            HttpMethod.Post, "/api/v1/reports", Access(reporter), new { targetType = "User", targetId = reporter.GetProperty("userId").GetString(), reason = "Özüm haqqında" });
        Assert.Equal("report_self", (await host.JsonAsync(self)).GetProperty("code").GetString());

        using var shortReason = await host.SendAsync(
            HttpMethod.Post, "/api/v1/reports", Access(reporter), new { targetType = "User", targetId = Guid.CreateVersion7(), reason = "ok" });
        Assert.Equal(HttpStatusCode.BadRequest, shortReason.StatusCode);
    }
}
