using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Features.Businesses.Common;
using Qonaqet.Domain.Businesses;
using Qonaqet.Domain.Gifts;
using Qonaqet.Domain.Social;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Businesses.Queries.ListBusinessRedemptions;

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

/// <summary>
/// <c>GET business/{businessId}/redemptions?date=YYYY-MM-DD</c> (E16-T04): bir Bakı iş günündəki təhvillər (default bu gün) — hədiyyə
/// təhvilləri (geri alma yazıları mənfi dəyərlə) və təhvil olunmuş claim-lər, ən yenilər əvvəl, üstəgəl mənbəyə görə say və dəyər.
/// İşçi də görür (<see cref="BusinessPermission.Operate"/>). Alıcı, göndərən, ianəçi və kateqoriya qaytarılmır; yalnız məhsul, mənbə,
/// dəyər, vaxt və təhvili aktorun özünün edib-etmədiyi.
/// </summary>
public sealed record ListBusinessRedemptionsQuery(BusinessId BusinessId, DateOnly? Date) : IQuery<BusinessRedemptionsDayDto>;

/// <param name="ByMe">Təhvili sorğunu edən aktorun özü edib.</param>
/// <param name="IsReversal">Geri alma yazısıdır (dəyər mənfidir).</param>
/// <param name="ReversesId">Geri alma yazısında: geri alınan təhvilin id-si (portal həmin sətirdə "Geri al" düyməsini göstərmir).</param>
public sealed record BusinessRedemptionItemDto(
    Guid Id, RedemptionSource Source, string Title, long ValueQepik, bool IsReversal, bool ByMe, DateTimeOffset At, Guid? ReversesId = null);

/// <param name="Count">Təhvil sayı (geri alınanlar çıxılmış).</param>
public sealed record RedemptionSourceTotalDto(RedemptionSource Source, int Count, long ValueQepik);

/// <param name="Truncated">Gün <see cref="ListBusinessRedemptionsHandler.MaxItems"/>-dən çox təhvil saxlayır; siyahı və cəmlər kəsilib.</param>
public sealed record BusinessRedemptionsDayDto(
    DateOnly Date,
    int Count,
    long ValueQepik,
    IReadOnlyList<RedemptionSourceTotalDto> Totals,
    IReadOnlyList<BusinessRedemptionItemDto> Items,
    bool Truncated);

public sealed class ListBusinessRedemptionsHandler(
    BusinessAccess access, IGiftRedemptionRepository giftRedemptions, IGiftRepository gifts, IClaimRepository claims, ICurrentUser currentUser, IClock clock)
    : IQueryHandler<ListBusinessRedemptionsQuery, BusinessRedemptionsDayDto>
{
    /// <summary>Bir gündə hər mənbədən (hədiyyə / claim) ən çox bu qədər yazı.</summary>
    public const int MaxItems = 1000;

    public async Task<Result<BusinessRedemptionsDayDto>> Handle(ListBusinessRedemptionsQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var grant = await access.RequireAsync(request.BusinessId, BusinessPermission.Operate, cancellationToken).ConfigureAwait(false);
        if (grant.IsFailure)
        {
            return grant.Error;
        }

        var date = request.Date ?? clock.BakuToday();
        var from = BakuTime.StartOfDayUtc(date);
        var to = BakuTime.EndOfDayUtc(date).AddTicks(-1);
        var actor = currentUser.ActorId;

        var giftPage = await giftRedemptions.ListAtBusinessAsync(request.BusinessId, from, to, MaxItems, cancellationToken).ConfigureAwait(false);
        var claimPage = await claims.ListRedeemedAtBusinessAsync(request.BusinessId, from, to, MaxItems, cancellationToken).ConfigureAwait(false);

        var giftById = new Dictionary<GiftId, Gift?>();
        foreach (var giftId in giftPage.Items.Select(r => r.GiftId).Distinct())
        {
            giftById[giftId] = await gifts.GetAsync(giftId, cancellationToken).ConfigureAwait(false);
        }

        var items = giftPage.Items
            .Select(r =>
            {
                var gift = giftById[r.GiftId];
                var source = gift?.Scope == GiftScope.Network ? RedemptionSource.NetworkVoucher : RedemptionSource.Gift;
                return new BusinessRedemptionItemDto(
                    r.Id.Value, source, GiftTitle(gift, r), r.ValueQepik, r.IsReversal, actor is { } a && r.StaffUserId == a, r.CreatedAt,
                    r.ReversesRedemptionId?.Value);
            })
            .Concat(claimPage.Items.Select(c => new BusinessRedemptionItemDto(
                c.Id.Value, SourceOf(c), c.Title, c.AmountQepik ?? 0, false, actor is { } a && c.RedeemedByStaffId == a, c.RedeemedAt!.Value)))
            .OrderByDescending(i => i.At)
            .ToList();

        var totals = items
            .GroupBy(i => i.Source)
            .OrderBy(g => g.Key)
            .Select(g => new RedemptionSourceTotalDto(g.Key, Count(g), g.Sum(i => i.ValueQepik)))
            .ToList();
        return new BusinessRedemptionsDayDto(
            date, Count(items), items.Sum(i => i.ValueQepik), totals, items, giftPage.Total > MaxItems || claimPage.Total > MaxItems);
    }

    private static int Count(IEnumerable<BusinessRedemptionItemDto> items) => items.Sum(i => i.IsReversal ? -1 : 1);

    private static RedemptionSource SourceOf(Claim claim) => claim.Source == ClaimSource.Pool
        ? RedemptionSource.Pool
        : claim.OfferType switch
        {
            OfferType.Suspended => RedemptionSource.Suspended,
            OfferType.Remote => RedemptionSource.Remote,
            _ => RedemptionSource.BusinessDaily,
        };

    /// <summary>Məhsul təhvilində sətirlərin adları (hədiyyənin snapshot-ından), vauçerdə növü — mesaj və şəxs yoxdur.</summary>
    private static string GiftTitle(Gift? gift, GiftRedemption redemption)
    {
        if (gift is null)
        {
            return "Hədiyyə";
        }

        if (gift.Kind == GiftKind.Voucher)
        {
            return gift.Scope == GiftScope.Network ? "Şəbəkə vauçeri" : "Vauçer";
        }

        var titles = gift.Items.DistinctBy(i => i.CatalogItemId).ToDictionary(i => i.CatalogItemId, i => i.Title);
        var lines = redemption.Lines
            .Select(l => $"{l.Qty} × {(titles.TryGetValue(l.CatalogItemId, out var title) ? title : "Məhsul")}")
            .ToList();
        return lines.Count == 0 ? "Hədiyyə" : string.Join(", ", lines);
    }
}
