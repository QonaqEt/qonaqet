using Microsoft.AspNetCore.Hosting;

namespace Qonaqet.IntegrationTests;

/// <summary>
/// Staging/Production mühitində qalxan test host-ları üçün sirlər: <c>ProductionSecretsGuard</c> onları məcburi
/// edir (E20-T01). Hamısı fərqli, ≥ 32 simvol və <c>dev-only</c> işarəsiz.
/// </summary>
public static class TestSecrets
{
    public static readonly IReadOnlyDictionary<string, string> Values = new Dictionary<string, string>(StringComparer.Ordinal)
    {
        ["Jwt:SigningKey"] = "test-jwt-signing-key-0123456789abcdef0123456789",
        ["Security:TokenHashSecret"] = "test-token-hash-secret-0123456789abcdef",
        ["Security:FinHashSecret"] = "test-fin-hash-secret-0123456789abcdef01",
        ["Security:QrSigningSecret"] = "test-qr-signing-secret-0123456789abcdef",
        ["Security:GiftLinkSealSecret"] = "test-gift-link-seal-secret-0123456789ab",
    };

    public static IWebHostBuilder UseTestSecrets(this IWebHostBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);
        foreach (var (key, value) in Values)
        {
            builder.UseSetting(key, value);
        }

        return builder;
    }
}
