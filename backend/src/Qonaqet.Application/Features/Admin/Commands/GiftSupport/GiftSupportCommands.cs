using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Common.Errors;
using Qonaqet.Application.Features.Admin.Queries.SearchGifts;
using Qonaqet.Application.Features.Gifts.Common;
using Qonaqet.Domain.Gifts;
using Qonaqet.Domain.Users;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;
using Qonaqet.SharedKernel.Validation;

namespace Qonaqet.Application.Features.Admin.Commands.GiftSupport;

/// <summary>
/// <c>POST admin/gifts/{id}/resend-email</c>: alıcıya çatdırılma emaili yenidən göndərilir. Açıq token saxlanılmadığı üçün (ADR 0007) yeni link
/// yaradılır: köhnə hash əvəz olunur, köhnə link (göndərənin paylaşdığı da) işləmir. Audit log-a yazılır.
/// </summary>
[RequiresRole(RoleNames.Admin)]
public sealed record ResendGiftEmailCommand(GiftId GiftId) : ICommand<AdminGiftDto>, INonTransactionalCommand;

/// <summary>
/// <c>POST admin/gifts/{id}/refund</c>: aktiv hədiyyənin istifadə olunmamış qalığı ödəyiciyə qaytarılır (kart → Payriff refund, partnyor →
/// balans). Pul hərəkətidir: <c>Idempotency-Key</c> məcburidir; təkrar çağırış gözləyən refundu yenidən cəhd edir.
/// </summary>
[RequiresRole(RoleNames.Admin)]
public sealed record RefundGiftCommand(GiftId GiftId, string Reason) : ICommand<AdminGiftDto>, INonTransactionalCommand, IIdempotentCommand;

public sealed class RefundGiftValidator : Validator<RefundGiftCommand>
{
    public RefundGiftValidator()
    {
        RuleFor<string?>(x => x.Reason).NotEmpty().MaxLength(500);
    }
}

public sealed class ResendGiftEmailHandler(
    IGiftRepository gifts, IGiftLinkTokens links, GiftTransactions transactions, GiftNotifications notifications, AdminGiftViews views,
    IOutbox outbox, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<ResendGiftEmailCommand, AdminGiftDto>
{
    public async Task<Result<AdminGiftDto>> Handle(ResendGiftEmailCommand request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var adminId = currentUser.ActorId ?? throw new InvalidOperationException("Autentifikasiya olunmuş aktor gözlənilirdi.");
        var gift = await gifts.GetAsync(request.GiftId, cancellationToken).ConfigureAwait(false);
        if (gift is null)
        {
            return GiftErrors.NotFound;
        }

        if (!AdminGiftViews.CanResendEmail(gift))
        {
            return GiftErrors.EmailNotResendable;
        }

        var issue = links.Issue();
        var now = clock.UtcNow;
        var version = gift.Version;
        gift.ReissueLink(issue.Secret, now, adminId);
        var audit = new AuditRecorded(now, adminId, "User", GiftAuditActions.ResendEmail, nameof(Gift), gift.Id.Value);
        if (!await transactions.SaveAsync(gift, version, cancellationToken, ct => outbox.AddAsync([audit], ct)).ConfigureAwait(false))
        {
            return GiftErrors.Changed;
        }

        // Açıq token yalnız yaddaşda: email-ə gedir, heç yerdə saxlanılmır və loglanmır.
        await notifications.DeliveryEmailAsync(gift, issue.Token, cancellationToken).ConfigureAwait(false);
        return await views.ToDtoAsync(gift, cancellationToken).ConfigureAwait(false);
    }
}

public sealed class RefundGiftHandler(
    IGiftRepository gifts, GiftTransactions transactions, GiftRefunder refunder, AdminGiftViews views, IOutbox outbox, ICurrentUser currentUser,
    IClock clock)
    : ICommandHandler<RefundGiftCommand, AdminGiftDto>
{
    public async Task<Result<AdminGiftDto>> Handle(RefundGiftCommand request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var adminId = currentUser.ActorId ?? throw new InvalidOperationException("Autentifikasiya olunmuş aktor gözlənilirdi.");
        var gift = await gifts.GetAsync(request.GiftId, cancellationToken).ConfigureAwait(false);
        if (gift is null)
        {
            return GiftErrors.NotFound;
        }

        if (gift.CanRefundByAdmin)
        {
            var now = clock.UtcNow;
            var version = gift.Version;
            var amount = gift.RemainingQepik;
            gift.RefundByAdmin(now, adminId);
            var audit = new AuditRecorded(now, adminId, "User", GiftAuditActions.AdminRefund, nameof(Gift), gift.Id.Value,
                new Dictionary<string, string?>
                {
                    ["reason"] = request.Reason.Trim(),
                    ["amountQepik"] = amount.ToString(System.Globalization.CultureInfo.InvariantCulture),
                });
            if (!await transactions.SaveAsync(gift, version, cancellationToken, ct => outbox.AddAsync([audit], ct)).ConfigureAwait(false))
            {
                return GiftErrors.Changed;
            }
        }
        else if (gift.RefundReason != GiftRefundReason.AdminRefund)
        {
            return GiftErrors.NotRefundable;
        }

        // Kart ödənişi: provayderdə refund (əlçatmazdırsa gift-refunds job-u təkrar cəhd edir). Təkrar sorğu yalnız gözləyəni icra edir.
        if (gift.RefundDueQepik > 0)
        {
            await refunder.RefundAsync(gift, cancellationToken).ConfigureAwait(false);
            gift = await gifts.GetAsync(request.GiftId, cancellationToken).ConfigureAwait(false) ?? gift;
        }

        return await views.ToDtoAsync(gift, cancellationToken).ConfigureAwait(false);
    }
}
