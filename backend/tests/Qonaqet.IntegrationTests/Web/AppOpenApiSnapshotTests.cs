using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Qonaqet.IntegrationTests.Web;

/// <summary>
/// "QONAQET API v1" OpenAPI sənədinin repo-dakı snapshot-ı (E17-T02). Veb client-i (<c>web/projects/api-client</c>) bu fayldan
/// öz generatorumuzla yaradılır; API dəyişib snapshot yenilənməyibsə bu test qırılır, snapshot yenilənibsə veb build-i tip
/// xətaları ilə qırılır. "QONAQET Partner API v1" sənədinin snapshot-ı (E19-T07) landing-in <c>/developers/partner-v1.json</c>
/// faylıdır: partnyorlar onu saytdan yükləyib Postman/Insomnia-ya import edir (sənəd özü Development xaricində açıq deyil).
/// Yeniləmək üçün: <c>QONAQET_OPENAPI_UPDATE=1</c> ilə bu testi işlət.
/// </summary>
public sealed class AppOpenApiSnapshotTests
{
    private const string SnapshotPath = "web/projects/api-client/openapi/app-v1.json";
    private const string PartnerSnapshotPath = "web/projects/landing/public/developers/partner-v1.json";

    [Fact]
    public async Task Committed_snapshot_matches_the_live_app_document()
    {
        await using var factory = new WebApplicationFactory<Api.Program>().WithWebHostBuilder(b => b.UseEnvironment("Development"));
        using var client = factory.CreateClient();

        var json = await client.GetStringAsync(new Uri("/openapi/v1.json", UriKind.Relative), TestContext.Current.CancellationToken);
        await AssertSnapshotAsync(SnapshotPath, Normalize(json));
    }

    [Fact]
    public async Task Landing_serves_the_current_partner_document()
    {
        await using var factory = new WebApplicationFactory<Integration.Api.Program>().WithWebHostBuilder(b => b.UseEnvironment("Development"));
        using var client = factory.CreateClient();

        var json = await client.GetStringAsync(new Uri("/openapi/partner-v1.json", UriKind.Relative), TestContext.Current.CancellationToken);
        await AssertSnapshotAsync(PartnerSnapshotPath, Normalize(json));
    }

    private static async Task AssertSnapshotAsync(string snapshotPath, string actual)
    {

        var path = Path.Combine(RepoRoot(), snapshotPath);
        if (Environment.GetEnvironmentVariable("QONAQET_OPENAPI_UPDATE") == "1")
        {
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            await File.WriteAllTextAsync(path, actual, TestContext.Current.CancellationToken);
        }

        Assert.True(File.Exists(path), $"{snapshotPath} yoxdur: QONAQET_OPENAPI_UPDATE=1 ilə bu testi işlət.");
        var expected = (await File.ReadAllTextAsync(path, TestContext.Current.CancellationToken)).ReplaceLineEndings("\n");
        Assert.True(
            expected == actual,
            $"{snapshotPath} köhnədir: API dəyişib. QONAQET_OPENAPI_UPDATE=1 ilə bu testi işlət və faylı commit et.");
    }

    /// <summary>Test serverinin ünvanı (<c>servers</c>) atılır; JSON sabit formatda yazılır.</summary>
    private static string Normalize(string json)
    {
        var node = JsonNode.Parse(json)!.AsObject();
        node.Remove("servers");
        var options = new JsonSerializerOptions { WriteIndented = true, Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
        return node.ToJsonString(options).ReplaceLineEndings("\n") + "\n";
    }

    private static string RepoRoot()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            if (File.Exists(Path.Combine(dir.FullName, "CLAUDE.md")))
            {
                return dir.FullName;
            }
        }

        throw new InvalidOperationException("Repo kökü (CLAUDE.md) tapılmadı.");
    }
}
