using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Qonaqet.Infrastructure.Persistence.Mongo.Migrations;
using Qonaqet.Infrastructure.Persistence.Postgres;

namespace Qonaqet.Infrastructure.Persistence;

/// <summary>
/// <c>--migrate</c> rejimi (E20-T06): staging/prod-da miqrasiyalar app-lar qalxmazdan <b>əvvəl</b>, bir dəfə, ayrıca konteynerdə
/// işləyir (<c>deploy/release/deploy.sh</c>). Ardıcıllıq: sirr yoxlaması → Mongo (backfill + partial indekslər + reference seed)
/// → Postgres (EF, advisory lock ilə). Uğursuzluqda çıxış kodu 1 və deploy dayanır; işləyən köhnə versiyaya toxunulmur.
/// </summary>
public static partial class MigrationRunner
{
    public const string Argument = "--migrate";

    public static bool IsRequested(IReadOnlyCollection<string> args) => args.Contains(Argument, StringComparer.Ordinal);

    /// <summary>Host-u yalnız miqrasiya üçün qurur: <c>ApplyMigrationsOnStartup</c> bu proses üçün açılır, demo seed bağlanır.</summary>
    public static void Configure(IConfigurationBuilder configuration) =>
        configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Mongo:ApplyMigrationsOnStartup"] = "true",
            ["Postgres:ApplyMigrationsOnStartup"] = "true",
            ["Mongo:SeedDemoData"] = "false",
        });

    public static async Task<int> RunAsync(IServiceProvider services, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(services);
        var logger = services.GetRequiredService<ILoggerFactory>().CreateLogger(typeof(MigrationRunner));
        var hosted = services.GetServices<IHostedService>().ToArray();
        var steps = new IHostedService?[]
        {
            hosted.OfType<Security.ProductionSecretsGuard>().FirstOrDefault(),
            hosted.OfType<MongoMigrationHostedService>().Single(),
            hosted.OfType<PostgresMigrationHostedService>().Single(),
        };

        try
        {
            foreach (var step in steps.OfType<IHostedService>())
            {
                LogStep(logger, step.GetType().Name);
                await step.StartAsync(cancellationToken).ConfigureAwait(false);
            }
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogFailed(logger, ex);
            return 1;
        }

        LogDone(logger);
        return 0;
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Miqrasiya addımı: {Step}")]
    private static partial void LogStep(ILogger logger, string step);

    [LoggerMessage(Level = LogLevel.Critical, Message = "Miqrasiya uğursuz oldu; deploy dayandırılmalıdır")]
    private static partial void LogFailed(ILogger logger, Exception exception);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Miqrasiyalar tamamlandı")]
    private static partial void LogDone(ILogger logger);
}
