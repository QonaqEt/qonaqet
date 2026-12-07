using System.Net;
using MongoDB.Bson;
using MongoDB.Driver;
using Qonaqet.IntegrationTests.Payments;
using static Qonaqet.IntegrationTests.Payments.PaymentTestData;

namespace Qonaqet.IntegrationTests.PublicSite;

/// <summary>Landing formaları (E19-T07): anonim qəbul, validasiya, honeypot və IP limiti.</summary>
[Collection(PaymentsCollection.Name)]
public sealed class PublicFormTests(PaymentsFixture fixture)
{
    [Fact]
    public async Task Forms_store_inquiries_drop_honeypot_submissions_and_are_rate_limited_per_ip()
    {
        fixture.SkipIfUnavailable();
        await using var host = await fixture.HostAsync();
        var partner = new
        {
            contactName = "Aynur Həsənova", organization = "Nar Kafe", email = "Aynur@NarKafe.az", phone = "+994 50 123 45 67",
            topic = "Cafe", message = "Nizamidə kafemiz var, qoşulmaq istəyirik.", website = "",
        };
        using (var ok = await host.PostAsync("/api/v1/public/partner-applications", partner))
        {
            Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
            Assert.True((await host.JsonAsync(ok)).GetProperty("received").GetBoolean());
        }

        using (var corporate = await host.PostAsync("/api/v1/public/corporate-inquiries", new
        {
            contactName = "Rauf", organization = "Bakı Texnologiya MMC", email = "hr@bakutech.az", topic = "Gifts", message = (string?)null, website = (string?)null,
            phone = (string?)null,
        }))
        {
            Assert.Equal(HttpStatusCode.OK, corporate.StatusCode);
        }

        using (var bot = await host.PostAsync("/api/v1/public/partner-applications", partner with { }))
        {
            Assert.Equal(HttpStatusCode.OK, bot.StatusCode);
        }

        using (var botTrap = await host.PostAsync("/api/v1/public/partner-applications", new
        {
            partner.contactName, partner.organization, email = "spam@bot.az", partner.phone, partner.topic, partner.message, website = "http://spam.example",
        }))
        {
            Assert.Equal(HttpStatusCode.OK, botTrap.StatusCode); // bot fərqi görmür
        }

        using (var invalid = await host.PostAsync("/api/v1/public/corporate-inquiries", new
        {
            contactName = "R", organization = "X MMC", email = "yanlış", phone = "abc", topic = (string?)null, message = (string?)null, website = (string?)null,
        }))
        {
            Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
            var body = await invalid.Content.ReadAsStringAsync(Ct);
            Assert.Contains("email_invalid", body, StringComparison.Ordinal);
            Assert.Contains("name_invalid", body, StringComparison.Ordinal);
            Assert.Contains("phone_invalid", body, StringComparison.Ordinal);
        }

        host.RateLimits.Deny = true; // IP limiti (public-form) dolub
        using (var limited = await host.PostAsync("/api/v1/public/partner-applications", partner))
        {
            Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
        }

        var docs = await host.Database.GetCollection<BsonDocument>("inquiries").Find(new BsonDocument("isDeleted", false)).ToListAsync(Ct);
        Assert.Equal(3, docs.Count);
        Assert.DoesNotContain(docs, d => d["email"].AsString == "spam@bot.az");
        Assert.Equal(2, docs.Count(d => d["kind"].AsString == "PartnerApplication" && d["email"].AsString == "aynur@narkafe.az"));
        Assert.All(docs, d => Assert.Equal("New", d["status"].AsString));
    }
}
