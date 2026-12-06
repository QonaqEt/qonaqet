using Qonaqet.Application.Common;
using Qonaqet.Domain.Businesses;
using Qonaqet.Domain.Gifts;

namespace Qonaqet.Application.Abstractions.Persistence;

/// <summary><c>gifts</c>: şəxsə ünvanlanmış hədiyyələr.</summary>
public interface IGiftRepository : IRepository<Gift, GiftId>
{
    /// <summary>
    /// Aqreqatı yalnız sənəd hələ <paramref name="expectedVersion"/> versiyasındadırsa yazır (optimistik konkurensiya; açıq tranzaksiya varsa
    /// onun içində). Başqası artıq dəyişibsə <c>false</c>.
    /// </summary>
    Task<bool> TryReplaceAsync(Gift gift, long expectedVersion, CancellationToken cancellationToken);

    /// <summary>
    /// Admin axtarışı (ən yenilər əvvəl): <paramref name="email"/> alıcının email-i və ya <paramref name="senderUserId"/> göndərən hesabıdır
    /// (ikisi də verilibsə OR). Heç biri yoxdursa son hədiyyələr. <paramref name="includeDeleted"/> yalnız admin üçündür.
    /// </summary>
    Task<PagedResult<Gift>> SearchForAdminAsync(string? email, Guid? senderUserId, bool includeDeleted, PageRequest page, CancellationToken cancellationToken);

    /// <summary>Link token-inin hash-i ilə (silinməmiş) hədiyyə.</summary>
    Task<Gift?> FindByLinkHashAsync(string linkTokenHash, CancellationToken cancellationToken);

    /// <summary>Qısa kodun hash-i ilə hədiyyə.</summary>
    Task<Gift?> FindByShortCodeAsync(string shortCodeHash, CancellationToken cancellationToken);

    /// <summary>Çatdırılma vaxtı çatmış <c>Scheduled</c> hədiyyələr, ən köhnə <c>deliverAt</c> əvvəl.</summary>
    Task<IReadOnlyList<Gift>> ListDueForDeliveryAsync(DateTimeOffset now, int limit, CancellationToken cancellationToken);

    /// <summary>Refundu hələ tamamlanmamış hədiyyələr (<c>refundDueQepik &gt; 0</c>), ən köhnələr əvvəl.</summary>
    Task<IReadOnlyList<Gift>> ListRefundDueAsync(int limit, CancellationToken cancellationToken);

    /// <summary>Müddəti bitmiş, hələ yekunlaşmamış (Scheduled və ya alıcının əlində olan) hədiyyələr, ən köhnə <c>expiresAt</c> əvvəl.</summary>
    Task<IReadOnlyList<Gift>> ListDueForExpiryAsync(DateTimeOffset now, int limit, CancellationToken cancellationToken);

    /// <summary>Müddətinin bitməsinə <paramref name="until"/>-ə qədər qalan, xatırlatması hələ getməmiş, alıcının əlində olan hədiyyələr.</summary>
    Task<IReadOnlyList<Gift>> ListDueForReminderAsync(DateTimeOffset now, DateTimeOffset until, int limit, CancellationToken cancellationToken);

    /// <summary>
    /// Korporativ fan-out paketini yazır: (<c>corporateOrderId</c>, <c>corporateRecipientIndex</c>) artıq varsa həmin hədiyyə atlanır (təkrar
    /// cəhd dublikat yaratmır). Yeni yazılanların sayı.
    /// </summary>
    Task<int> AddCorporateBatchAsync(IReadOnlyList<Gift> gifts, CancellationToken cancellationToken);

    /// <summary>Korporativ sifarişin bütün hədiyyələri (hesabat üçün).</summary>
    Task<IReadOnlyList<Gift>> ListForCorporateOrderAsync(Guid corporateOrderId, CancellationToken cancellationToken);

    /// <summary>Göndərənin hədiyyələri, ən yenilər əvvəl.</summary>
    Task<IReadOnlyList<Gift>> ListSentAsync(Guid senderUserId, int limit, CancellationToken cancellationToken);

    /// <summary>Alıcının (hesabına bağlı) çatdırılmış hədiyyələri, ən yenilər əvvəl.</summary>
    Task<IReadOnlyList<Gift>> ListReceivedAsync(Guid recipientUserId, int limit, CancellationToken cancellationToken);

    /// <summary>
    /// Biznesdə satılmış hədiyyələr (ödənilmiş: <c>AwaitingPayment</c> və <c>Cancelled</c> xaric), <c>[from, to]</c> yaradılma aralığında,
    /// ən çox <paramref name="limit"/>; yalnız vaxt və dəyər (hesabat üçün projeksiya).
    /// </summary>
    Task<IReadOnlyList<GiftSale>> ListSalesAtBusinessAsync(
        BusinessId businessId, DateTimeOffset from, DateTimeOffset to, int limit, CancellationToken cancellationToken);

    /// <summary>Hədiyyələrin əhatəsi (biznes / şəbəkə), id-yə görə.</summary>
    Task<IReadOnlyDictionary<GiftId, GiftScope>> ScopesAsync(IReadOnlyCollection<GiftId> giftIds, CancellationToken cancellationToken);
}

/// <summary><c>giftRedemptions</c> (append-only).</summary>
public interface IGiftRedemptionRepository
{
    Task AddAsync(GiftRedemption redemption, CancellationToken cancellationToken);

    Task<IReadOnlyList<GiftRedemption>> ListForGiftAsync(GiftId giftId, CancellationToken cancellationToken);

    Task<GiftRedemption?> GetAsync(GiftRedemptionId id, CancellationToken cancellationToken);

    /// <summary>Bu təhvilin tərs yazısı varmı (artıq geri alınıb).</summary>
    Task<bool> IsReversedAsync(GiftRedemptionId id, CancellationToken cancellationToken);

    /// <summary>Biznesdəki təhvillər (tərs yazılar daxil) <c>[from, to]</c> aralığında, ən yenilər əvvəl, ən çox <paramref name="limit"/>; və ümumi say.</summary>
    Task<(IReadOnlyList<GiftRedemption> Items, long Total)> ListAtBusinessAsync(
        BusinessId businessId, DateTimeOffset from, DateTimeOffset to, int limit, CancellationToken cancellationToken);

    /// <summary>Biznesdəki təhvillərin (tərs yazılar daxil) vaxtı, hədiyyəsi və dəyəri <c>[from, to]</c> aralığında, ən çox <paramref name="limit"/>.</summary>
    Task<IReadOnlyList<GiftRedemptionValue>> ListValuesAtBusinessAsync(
        BusinessId businessId, DateTimeOffset from, DateTimeOffset to, int limit, CancellationToken cancellationToken);
}

/// <summary>Satılmış hədiyyə: yaradılma vaxtı və məbləği.</summary>
public sealed record GiftSale(DateTimeOffset At, long AmountQepik);

/// <summary>Hədiyyə təhvili: vaxt, hədiyyə, dəyər (tərs yazıda mənfi).</summary>
public sealed record GiftRedemptionValue(DateTimeOffset At, GiftId GiftId, long ValueQepik, bool IsReversal);
