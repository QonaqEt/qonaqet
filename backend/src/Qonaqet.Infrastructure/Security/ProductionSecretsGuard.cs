using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;

namespace Qonaqet.Infrastructure.Security;

/// <summary>
/// Development-dən başqa mühitdə (staging, prod) host sirləri yoxlamadan qalxmır (E20-T01, ASVS 5.0 V13).
/// Əvvəl çatışmayan sirr yalnız ilk istifadədə xəta verirdi, docker-compose-un <c>dev-only</c> defolt dəyərləri isə
/// səssizcə qəbul olunurdu. İndi hər imza/hash açarı məcburidir, ən azı 32 simvoldur, bir-birindən fərqlidir və
/// <c>dev-only</c> işarəsi daşımır; verilmiş infrastruktur sirləri də <c>dev-only</c> ola bilməz.
/// </summary>
public sealed class ProductionSecretsGuard(IConfiguration configuration, IHostEnvironment environment) : IHostedService
{
    public const int MinimumLength = 32;
    public const string DevelopmentMarker = "dev-only";

    /// <summary>Hər host üçün məcburi açarlar (imza, HMAC, şifrələmə).</summary>
    public static readonly IReadOnlyList<string> RequiredKeys =
    [
        "Jwt:SigningKey",
        "Security:TokenHashSecret",
        "Security:FinHashSecret",
        "Security:QrSigningSecret",
        "Security:GiftLinkSealSecret",
    ];

    /// <summary>Verilibsə dev dəyəri ola bilməyən infrastruktur sirləri.</summary>
    public static readonly IReadOnlyList<string> OptionalKeys =
    [
        "Storage:SecretKey",
        "Payriff:AppKey",
        "ConnectionStrings:Postgres",
        "RabbitMq:Uri",
        "Smtp:Password",
    ];

    public Task StartAsync(CancellationToken cancellationToken)
    {
        if (environment.IsDevelopment())
        {
            return Task.CompletedTask;
        }

        var problems = Validate(configuration);
        return problems.Count == 0
            ? Task.CompletedTask
            : throw new InvalidOperationException(
                $"{environment.EnvironmentName}: sirr konfiqurasiyası təhlükəsiz deyil — {string.Join("; ", problems)}");
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    /// <summary>Problemlərin siyahısı (dəyərlərin özü heç vaxt mesaja düşmür, yalnız açar adları).</summary>
    public static IReadOnlyList<string> Validate(IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        var problems = new List<string>();
        var seen = new Dictionary<string, string>(StringComparer.Ordinal);

        foreach (var key in RequiredKeys)
        {
            var value = configuration[key];
            if (string.IsNullOrWhiteSpace(value))
            {
                problems.Add($"{key} verilməyib");
                continue;
            }

            if (value.Length < MinimumLength)
            {
                problems.Add($"{key} {MinimumLength} simvoldan qısadır");
            }

            if (value.Contains(DevelopmentMarker, StringComparison.OrdinalIgnoreCase))
            {
                problems.Add($"{key} dev dəyəridir");
            }

            if (seen.TryGetValue(value, out var other))
            {
                problems.Add($"{key} və {other} eyni açardır");
            }
            else
            {
                seen[value] = key;
            }
        }

        foreach (var key in OptionalKeys)
        {
            if (configuration[key] is { Length: > 0 } value && value.Contains(DevelopmentMarker, StringComparison.OrdinalIgnoreCase))
            {
                problems.Add($"{key} dev dəyəridir");
            }
        }

        return problems;
    }
}
