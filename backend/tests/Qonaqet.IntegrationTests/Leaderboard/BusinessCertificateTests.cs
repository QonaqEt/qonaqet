using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Qonaqet.Domain.Leaderboard;
using Qonaqet.Infrastructure.Messaging.Consumers;
using Qonaqet.Infrastructure.Persistence.Postgres;
using Qonaqet.IntegrationTests.Corporate;
using Qonaqet.IntegrationTests.Gifts;
using Qonaqet.IntegrationTests.Identity;
using Qonaqet.IntegrationTests.Payments;
using static Qonaqet.IntegrationTests.Payments.PaymentTestData;

namespace Qonaqet.IntegrationTests.Leaderboard;

/// <summary>
/// Biznes portalı → Reytinq (E17-T09): biznesin yeri və "Ayın ən qonaqpərvər biznesi" sertifikatı. Sertifikatı yalnız aylıq lövhədə #1 olan
/// biznesin sahibi istəyə bilər; PDF Worker-də yaradılır; başqasının sertifikatı görünmür; işçi icazəsizdir.
/// </summary>
[Collection(PaymentsCollection.Name)]
public sealed class BusinessCertificateTests(PaymentsFixture fixture)
{
    [Fact]
    public async Task Monthly_winner_requests_certificate_pdf_and_others_cannot()
    {
        fixture.SkipIfUnavailable();
        await using var host = await fixture.HostAsync(configure: CorporateTestData.Services);
        var winner = await GiftTestData.ShopAsync(host, "cert-win");
        var runnerUp = await GiftTestData.ShopAsync(host, "cert-two");
        await ScoreAsync(host, winner.Id, 1_000_000);
        await ScoreAsync(host, runnerUp.Id, 999_999);
        var month = LeaderboardPeriod.Current(LeaderboardPeriodType.Month, host.Clock.UtcNow).Key;
        var owner = Access(winner.Owner);

        JsonElement standing;
        using (var response = await host.GetAsync($"/api/v1/business/{winner.Id}/leaderboard", owner))
        {
            standing = await host.JsonAsync(response);
            Assert.True(response.IsSuccessStatusCode, standing.GetRawText());
        }

        var monthPlace = standing.GetProperty("places").EnumerateArray().First(p => p.GetProperty("periodType").GetString() == "Month");
        Assert.Equal((month, 1, 1_000_000), (monthPlace.GetProperty("periodKey").GetString(), monthPlace.GetProperty("rank").GetInt32(), monthPlace.GetProperty("points").GetInt32()));
        Assert.Equal([month], standing.GetProperty("certificatePeriods").EnumerateArray().Select(p => p.GetString()));

        // İkinci yer, işçi, uyğun olmayan ay və başqasının biznesi rədd olunur.
        Assert.Equal("certificate_not_eligible", await CodeAsync(host, $"/api/v1/business/{runnerUp.Id}/certificates", Access(runnerUp.Owner), month));
        Assert.Equal("business_access_denied", await CodeAsync(host, $"/api/v1/business/{winner.Id}/certificates", Access(winner.Shop.Staff), month));
        Assert.Equal("certificate_period_invalid", await CodeAsync(host, $"/api/v1/business/{winner.Id}/certificates", owner, "2020-01"));

        string id;
        using (var request = await host.SendAsync(HttpMethod.Post, $"/api/v1/business/{winner.Id}/certificates", owner, new { periodKey = month }))
        {
            var body = await host.JsonAsync(request);
            Assert.Equal(HttpStatusCode.Accepted, request.StatusCode);
            Assert.Equal("Pending", body.GetProperty("status").GetString());
            id = body.GetProperty("id").GetString()!;
        }

        using (var pending = await host.GetAsync($"/api/v1/business/{winner.Id}/certificates/{id}/file", owner))
        {
            Assert.Equal(HttpStatusCode.Conflict, pending.StatusCode);
        }

        Assert.Equal(1, await DeliverAsync(host, new BusinessCertificatesConsumer(host.Services.GetRequiredService<IServiceScopeFactory>())));
        using (var status = await host.GetAsync($"/api/v1/business/{winner.Id}/certificates/{id}", owner))
        {
            Assert.Equal("Ready", (await host.JsonAsync(status)).GetProperty("status").GetString());
        }

        using (var file = await host.GetAsync($"/api/v1/business/{winner.Id}/certificates/{id}/file", owner))
        {
            Assert.Equal("application/pdf", file.Content.Headers.ContentType?.MediaType);
            var pdf = Encoding.UTF8.GetString(await file.Content.ReadAsByteArrayAsync(Ct));
            Assert.StartsWith("%PDF", pdf, StringComparison.Ordinal);
            Assert.Contains("title=Ayın ən qonaqpərvər biznesi", pdf, StringComparison.Ordinal);
            Assert.Contains("1000000 xal", pdf, StringComparison.Ordinal);
        }

        // Başqa biznesin sahibi bu sertifikatı görmür (həm öz biznesi üzərindən, həm qalibin üzərindən).
        using (var foreign = await host.GetAsync($"/api/v1/business/{runnerUp.Id}/certificates/{id}", Access(runnerUp.Owner)))
        {
            Assert.Equal(HttpStatusCode.NotFound, foreign.StatusCode);
        }

        using (var foreign = await host.GetAsync($"/api/v1/business/{winner.Id}/certificates/{id}/file", Access(runnerUp.Owner)))
        {
            Assert.Equal(HttpStatusCode.Forbidden, foreign.StatusCode);
        }

        using (var list = await host.GetAsync($"/api/v1/business/{winner.Id}/leaderboard", owner))
        {
            var certificates = (await host.JsonAsync(list)).GetProperty("certificates");
            Assert.Equal(id, Assert.Single(certificates.EnumerateArray()).GetProperty("id").GetString());
        }
    }

    private static async Task ScoreAsync(ApiTestHost host, Guid businessId, int points)
    {
        await using var scope = host.Services.CreateAsyncScope();
        var context = scope.ServiceProvider.GetRequiredService<QonaqetDbContext>();
        await LeaderboardAggregates.AddAsync(
            context, ScoreEvent.Award(ScoreSubjectType.Business, businessId, ScoringPolicy.ClaimSource, Guid.CreateVersion7(), points, 1, 0, host.Clock.UtcNow), Ct);
        await context.SaveChangesAsync(Ct);
    }

    private static async Task<string?> CodeAsync(ApiTestHost host, string path, string access, string periodKey)
    {
        using var response = await host.SendAsync(HttpMethod.Post, path, access, new { periodKey });
        var json = await host.JsonAsync(response);
        Assert.False(response.IsSuccessStatusCode, json.GetRawText());
        return json.GetProperty("code").GetString();
    }
}
