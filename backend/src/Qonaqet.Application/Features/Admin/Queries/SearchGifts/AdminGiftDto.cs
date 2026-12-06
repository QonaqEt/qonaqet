using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Features.Gifts.Common;
using Qonaqet.Domain.Businesses;
using Qonaqet.Domain.Gifts;
using Qonaqet.Domain.Users;

namespace Qonaqet.Application.Features.Admin.Queries.SearchGifts;

/// <summary>
/// Admin görünüşü (dəstək): hədiyyənin bütün vəziyyəti, göndərən və alıcı. Yalnız <c>Admin</c> rolu görür; link token-i və qısa kod heç vaxt
/// qaytarılmır.
/// </summary>
public sealed record AdminGiftDto(
    Guid Id,
    GiftKind Kind,
    GiftScope Scope,
    Guid? BusinessId,
    string? BusinessName,
    IReadOnlyList<GiftItemDto> Items,
    long AmountQepik,
    long RemainingQepik,
    long RedeemedQepik,
    long RefundedQepik,
    long RefundDueQepik,
    long DonatedQepik,
    GiftStatus Status,
    GiftTheme Theme,
    SenderDisplay SenderDisplay,
    string SenderName,
    Guid? SenderUserId,
    string? SenderEmail,
    Guid? CorporateOrderId,
    Guid? PartnerClientId,
    string RecipientName,
    string? RecipientEmail,
    Guid? RecipientUserId,
    Guid? PaymentId,
    DateTimeOffset CreatedAt,
    DateTimeOffset? PaidAt,
    DateTimeOffset DeliverAt,
    DateTimeOffset? DeliveredAt,
    DateTimeOffset? OpenedAt,
    DateTimeOffset ExpiresAt,
    GiftExpiryAction ExpiryAction,
    bool IsSandbox,
    bool IsDeleted,
    bool CanResendEmail,
    bool CanRefund);

/// <summary>Hədiyyələri admin DTO-suna çevirir (biznes adları və göndərən email-ləri bir dəfə oxunur).</summary>
public sealed class AdminGiftViews(IBusinessRepository businesses, IUserRepository users)
{
    public async Task<IReadOnlyList<AdminGiftDto>> ToDtosAsync(IReadOnlyList<Gift> gifts, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(gifts);
        var businessNames = new Dictionary<BusinessId, string?>();
        var senderEmails = new Dictionary<Guid, string?>();
        var result = new List<AdminGiftDto>(gifts.Count);
        foreach (var gift in gifts)
        {
            string? businessName = null;
            if (gift.BusinessId is { } businessId)
            {
                if (!businessNames.TryGetValue(businessId, out businessName))
                {
                    businessName = (await businesses.GetAsync(businessId, cancellationToken).ConfigureAwait(false))?.Name;
                    businessNames[businessId] = businessName;
                }
            }

            string? senderEmail = null;
            if (gift.SenderUserId is { } senderId && !senderEmails.TryGetValue(senderId, out senderEmail))
            {
                senderEmail = (await users.GetAsync(UserId.From(senderId), cancellationToken).ConfigureAwait(false))?.Email;
                senderEmails[senderId] = senderEmail;
            }

            result.Add(ToDto(gift, businessName, senderEmail));
        }

        return result;
    }

    public async Task<AdminGiftDto> ToDtoAsync(Gift gift, CancellationToken cancellationToken) =>
        (await ToDtosAsync([gift], cancellationToken).ConfigureAwait(false))[0];

    public static bool CanResendEmail(Gift gift)
    {
        ArgumentNullException.ThrowIfNull(gift);
        return gift.IsLive && gift.RecipientEmail is not null;
    }

    private static AdminGiftDto ToDto(Gift gift, string? businessName, string? senderEmail) => new(
        gift.Id.Value,
        gift.Kind,
        gift.Scope,
        gift.BusinessId?.Value,
        businessName,
        GiftPresenter.Items(gift),
        gift.AmountQepik,
        gift.RemainingQepik,
        gift.RedeemedQepik,
        gift.RefundedQepik,
        gift.RefundDueQepik,
        gift.DonatedQepik,
        gift.Status,
        gift.Theme,
        gift.SenderDisplay,
        gift.SenderName,
        gift.SenderUserId,
        senderEmail,
        gift.CorporateOrderId,
        gift.PartnerClientId,
        gift.RecipientName,
        gift.RecipientEmail,
        gift.RecipientUserId,
        gift.PaymentId,
        gift.CreatedAt,
        gift.PaidAt,
        gift.DeliverAt,
        gift.DeliveredAt,
        gift.OpenedAt,
        gift.ExpiresAt,
        gift.ExpiryAction,
        gift.IsSandbox,
        gift.IsDeleted,
        CanResendEmail(gift),
        gift.CanRefundByAdmin);
}
