using System.Reflection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Qonaqet.Api.Controllers;
using Qonaqet.Infrastructure.Web;

namespace Qonaqet.ArchitectureTests;

/// <summary>
/// Təhlükəsizlik baxışı (E20-T01, ASVS 5.0 V2 və V6): OTP, claim, hədiyyə linki, təhvil və ödəniş endpoint-ləri
/// rate limit-siz qala bilməz. Siyahı açıqdır: yeni həssas endpoint əlavə olunanda bura da yazılır.
/// </summary>
public sealed class RateLimitCoverageTests
{
    public static TheoryData<Type, string, string> SensitiveEndpoints => new()
    {
        { typeof(AuthController), nameof(AuthController.SendOtp), RateLimitPolicies.Otp },
        { typeof(AuthController), nameof(AuthController.VerifyOtp), RateLimitPolicies.Otp },
        { typeof(AuthController), nameof(AuthController.Refresh), RateLimitPolicies.Auth },
        { typeof(SocialController), nameof(SocialController.ClaimOffer), RateLimitPolicies.Claim },
        { typeof(SocialController), nameof(SocialController.ClaimFromPool), RateLimitPolicies.Claim },
        { typeof(SocialController), nameof(SocialController.MyClaim), RateLimitPolicies.Claim },
        { typeof(GiftsController), nameof(GiftsController.Create), RateLimitPolicies.Payment },
        { typeof(GiftsController), nameof(GiftsController.ShareLink), RateLimitPolicies.GiftLink },
        { typeof(GiftsController), nameof(GiftsController.ReissueLink), RateLimitPolicies.GiftLink },
        { typeof(PublicGiftsController), nameof(PublicGiftsController.Get), RateLimitPolicies.GiftLink },
        { typeof(PublicGiftsController), nameof(PublicGiftsController.Preview), RateLimitPolicies.GiftPreview },
        { typeof(PublicGiftsController), nameof(PublicGiftsController.Claim), RateLimitPolicies.GiftLink },
        { typeof(BusinessRedeemController), nameof(BusinessRedeemController.Preview), RateLimitPolicies.Redeem },
        { typeof(BusinessRedeemController), nameof(BusinessRedeemController.Redeem), RateLimitPolicies.Redeem },
        { typeof(BusinessRedeemController), nameof(BusinessRedeemController.Reverse), RateLimitPolicies.Redeem },
        { typeof(PaymentsController), nameof(PaymentsController.Get), RateLimitPolicies.Payment },
        { typeof(PaymentsController), nameof(PaymentsController.PayriffCallback), RateLimitPolicies.PaymentCallback },
        { typeof(CorporateController), nameof(CorporateController.Pay), RateLimitPolicies.Payment },
        { typeof(PublicSiteController), nameof(PublicSiteController.PartnerApplication), RateLimitPolicies.PublicForm },
        { typeof(PublicSiteController), nameof(PublicSiteController.CorporateInquiry), RateLimitPolicies.PublicForm },
    };

    [Theory]
    [MemberData(nameof(SensitiveEndpoints))]
    public void Sensitive_endpoint_has_its_rate_limit_policy(Type controller, string action, string policy)
    {
        ArgumentNullException.ThrowIfNull(controller);
        var method = controller.GetMethod(action, BindingFlags.Public | BindingFlags.Instance);
        Assert.True(method is not null, $"{controller.Name}.{action} tapılmadı");
        Assert.Equal(policy, EffectivePolicy(controller, method));
    }

    [Fact]
    public void Every_donation_action_is_rate_limited_as_payment()
    {
        foreach (var method in Actions(typeof(DonationsController)))
        {
            Assert.Equal(RateLimitPolicies.Payment, EffectivePolicy(typeof(DonationsController), method));
        }
    }

    [Fact]
    public void Every_partner_api_action_is_rate_limited()
    {
        var controllers = typeof(Integration.Api.Program).Assembly.GetTypes()
            .Where(t => typeof(ControllerBase).IsAssignableFrom(t) && !t.IsAbstract);
        var missing = controllers
            .SelectMany(c => Actions(c).Select(m => (c, m)))
            .Where(x => EffectivePolicy(x.c, x.m) is null)
            .Select(x => $"{x.c.Name}.{x.m.Name}")
            .ToArray();
        Assert.Empty(missing);
    }

    private static IEnumerable<MethodInfo> Actions(Type controller) =>
        controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
            .Where(m => m.GetCustomAttributes<Microsoft.AspNetCore.Mvc.Routing.HttpMethodAttribute>().Any());

    private static string? EffectivePolicy(Type controller, MethodInfo method)
    {
        if (method.GetCustomAttribute<DisableRateLimitingAttribute>() is not null)
        {
            return null;
        }

        return method.GetCustomAttribute<EnableRateLimitingAttribute>()?.PolicyName
            ?? controller.GetCustomAttribute<EnableRateLimitingAttribute>()?.PolicyName;
    }
}
