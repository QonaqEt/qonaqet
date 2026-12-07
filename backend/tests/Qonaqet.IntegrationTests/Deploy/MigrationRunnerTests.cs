using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using MongoDB.Bson;
using MongoDB.Driver;
using Npgsql;
using Qonaqet.Infrastructure;
using Qonaqet.Infrastructure.Persistence;
using Qonaqet.IntegrationTests.Payments;

namespace Qonaqet.IntegrationTests.Deploy;

/// <summary>
/// <c>worker --migrate</c> (E20-T06): boş bazalarda Mongo indeksləri + reference seed və Postgres sxemi yaradılır, ikinci
/// işləmə heç nə dəyişmir (idempotent), staging-də sirr yoxdursa miqrasiya başlamadan 1 qaytarır.
/// </summary>
[Collection(PaymentsCollection.Name)]
public sealed class MigrationRunnerTests(PaymentsFixture fixture)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Migrate_creates_schema_once_and_is_idempotent()
    {
        fixture.SkipIfUnavailable();
        var postgres = await fixture.Postgres.NewDatabaseAsync();
        var mongo = fixture.Mongo.NewDatabase();

        Assert.Equal(0, await RunAsync(postgres, mongo.DatabaseNamespace.DatabaseName, withSecrets: true));
        var migrations = await CountAsync(postgres, "SELECT count(*) FROM qonaqet.__ef_migrations_history");
        Assert.True(migrations > 0);
        Assert.True(await CountAsync(postgres, "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'qonaqet'") > 10);
        var categories = await mongo.GetCollection<BsonDocument>("categories").CountDocumentsAsync(FilterDefinition<BsonDocument>.Empty, cancellationToken: Ct);
        Assert.Equal(4, categories);
        var userIndexes = await (await mongo.GetCollection<BsonDocument>("users").Indexes.ListAsync(Ct)).ToListAsync(Ct);
        Assert.Contains(userIndexes, i => i.Contains("partialFilterExpression"));

        // İkinci işləmə: yeni migrasiya yoxdur, seed təkrarlanmır.
        Assert.Equal(0, await RunAsync(postgres, mongo.DatabaseNamespace.DatabaseName, withSecrets: true));
        Assert.Equal(migrations, await CountAsync(postgres, "SELECT count(*) FROM qonaqet.__ef_migrations_history"));
        Assert.Equal(4, await mongo.GetCollection<BsonDocument>("categories").CountDocumentsAsync(FilterDefinition<BsonDocument>.Empty, cancellationToken: Ct));
    }

    [Fact]
    public async Task Migrate_refuses_to_start_without_production_secrets()
    {
        fixture.SkipIfUnavailable();
        var postgres = await fixture.Postgres.NewDatabaseAsync();
        var mongo = fixture.Mongo.NewDatabase();

        Assert.Equal(1, await RunAsync(postgres, mongo.DatabaseNamespace.DatabaseName, withSecrets: false));
        Assert.Equal(0, await CountAsync(postgres, "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'qonaqet'"));
    }

    private async Task<int> RunAsync(string postgres, string mongoDatabase, bool withSecrets)
    {
        var builder = Host.CreateApplicationBuilder(new HostApplicationBuilderSettings { EnvironmentName = "Staging", DisableDefaults = true });
        var settings = new Dictionary<string, string?>
        {
            ["Mongo:ConnectionString"] = fixture.Mongo.ConnectionString,
            ["Mongo:Database"] = mongoDatabase,
            ["ConnectionStrings:Postgres"] = postgres,
        };
        if (withSecrets)
        {
            foreach (var (key, value) in TestSecrets.Values)
            {
                settings[key] = value;
            }
        }

        builder.Configuration.AddInMemoryCollection(settings);
        MigrationRunner.Configure(builder.Configuration);
        builder.Services.AddLogging();
        builder.Services.AddInfrastructure(builder.Configuration);
        using var host = builder.Build();
        return await MigrationRunner.RunAsync(host.Services, Ct);
    }

    private static async Task<long> CountAsync(string connectionString, string sql)
    {
        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync(Ct);
        await using var command = new NpgsqlCommand(sql, connection);
        return Convert.ToInt64(await command.ExecuteScalarAsync(Ct), System.Globalization.CultureInfo.InvariantCulture);
    }
}
