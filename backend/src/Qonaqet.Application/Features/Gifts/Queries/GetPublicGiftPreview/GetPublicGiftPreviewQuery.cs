using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Common.Errors;
using Qonaqet.Application.Features.Gifts.Commands.OpenPublicGift;
using Qonaqet.Domain.Gifts;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Gifts.Queries.GetPublicGiftPreview;

/// <summary>Link önizləməsi: tema və göndərənin göstərilən adı (anonimdə "Anonim dost"). Məzmun, kodlar və alıcı yoxdur.</summary>
public sealed record PublicGiftPreviewDto(GiftTheme Theme, string SenderName);

/// <summary>
/// <c>GET public/gifts/{token}/preview</c> (anonim, rate-limitli): landing-in server render-i və link önizləmələri (WhatsApp, Telegram)
/// üçün. Hədiyyəni <b>açılmış saymır</b> — "Hədiyyənizə baxıldı" bildirişi yalnız alıcının brauzeri tam hədiyyəni istəyəndə gedir.
/// </summary>
[PublicRequest]
public sealed record GetPublicGiftPreviewQuery(string Token) : IQuery<PublicGiftPreviewDto>
{
    /// <summary>Token heç vaxt loga düşməsin.</summary>
    public override string ToString() => nameof(GetPublicGiftPreviewQuery);
}

public sealed class GetPublicGiftPreviewHandler(IGiftRepository gifts, IGiftLinkTokens links)
    : IQueryHandler<GetPublicGiftPreviewQuery, PublicGiftPreviewDto>
{
    public async Task<Result<PublicGiftPreviewDto>> Handle(GetPublicGiftPreviewQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var gift = await GiftLinks.FindVisibleAsync(gifts, links, request.Token, cancellationToken).ConfigureAwait(false);
        return gift is null ? GiftErrors.NotFound : new PublicGiftPreviewDto(gift.Theme, gift.SenderDisplayName);
    }
}
