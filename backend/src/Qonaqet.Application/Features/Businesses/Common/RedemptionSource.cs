using Qonaqet.Domain.Gifts;
using Qonaqet.Domain.Social;

namespace Qonaqet.Application.Features.Businesses.Common;

/// <summary>Təhvilin mənbəyi (biznes hesabatlarındakı bölgü).</summary>
public enum RedemptionSource
{
    Gift,
    NetworkVoucher,
    Pool,
    Remote,
    BusinessDaily,
    Suspended,
}

/// <param name="Count">Təhvil sayı (geri alınanlar çıxılmış).</param>
public sealed record RedemptionSourceTotalDto(RedemptionSource Source, int Count, long ValueQepik);

public static class RedemptionSources
{
    /// <summary>Hədiyyə təhvilinin mənbəyi: şəbəkə vauçeri və ya biznes hədiyyəsi.</summary>
    public static RedemptionSource Of(GiftScope? scope) => scope == GiftScope.Network ? RedemptionSource.NetworkVoucher : RedemptionSource.Gift;

    /// <summary>Claim təhvilinin mənbəyi: hovuz və ya təklifin növü.</summary>
    public static RedemptionSource Of(Claim claim)
    {
        ArgumentNullException.ThrowIfNull(claim);
        return claim.Source == ClaimSource.Pool
            ? RedemptionSource.Pool
            : claim.OfferType switch
            {
                OfferType.Suspended => RedemptionSource.Suspended,
                OfferType.Remote => RedemptionSource.Remote,
                _ => RedemptionSource.BusinessDaily,
            };
    }
}
