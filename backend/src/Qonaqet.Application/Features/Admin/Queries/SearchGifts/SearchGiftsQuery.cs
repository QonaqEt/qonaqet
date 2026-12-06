using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Common;
using Qonaqet.Application.Common.Errors;
using Qonaqet.Domain.Gifts;
using Qonaqet.Domain.Users;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Admin.Queries.SearchGifts;

/// <summary>
/// <c>GET admin/gifts?query=</c>: hədiyyə ID-si ilə dəqiq, email ilə alıcının email-i və ya həmin email-li göndərən hesabı üzrə axtarış;
/// boş sorğu son hədiyyələri qaytarır. Ən yenilər əvvəl.
/// </summary>
[RequiresRole(RoleNames.Admin)]
public sealed record SearchGiftsQuery(string? Query, bool IncludeDeleted, int? Page, int? PageSize) : IQuery<PagedResult<AdminGiftDto>>;

/// <summary><c>GET admin/gifts/{id}</c>.</summary>
[RequiresRole(RoleNames.Admin)]
public sealed record GetGiftForAdminQuery(GiftId GiftId) : IQuery<AdminGiftDto>;

public sealed class SearchGiftsHandler(IGiftRepository gifts, IUserRepository users, AdminGiftViews views)
    : IQueryHandler<SearchGiftsQuery, PagedResult<AdminGiftDto>>
{
    public async Task<Result<PagedResult<AdminGiftDto>>> Handle(SearchGiftsQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var term = request.Query?.Trim();
        if (Guid.TryParse(term, out var id))
        {
            var gift = await gifts.GetAsync(GiftId.From(id), cancellationToken).ConfigureAwait(false);
            return gift is null
                ? new PagedResult<AdminGiftDto>([], 0)
                : new PagedResult<AdminGiftDto>([await views.ToDtoAsync(gift, cancellationToken).ConfigureAwait(false)], 1);
        }

        string? email = null;
        Guid? senderUserId = null;
        if (!string.IsNullOrEmpty(term))
        {
            email = EmailAddress.Normalize(term);
            senderUserId = (await users.GetByEmailAsync(email, cancellationToken).ConfigureAwait(false))?.Id.Value;
        }

        var page = await gifts.SearchForAdminAsync(email, senderUserId, request.IncludeDeleted, PageRequest.Of(request.Page, request.PageSize), cancellationToken)
            .ConfigureAwait(false);
        return new PagedResult<AdminGiftDto>(await views.ToDtosAsync(page.Items, cancellationToken).ConfigureAwait(false), page.Total);
    }
}

public sealed class GetGiftForAdminHandler(IGiftRepository gifts, AdminGiftViews views) : IQueryHandler<GetGiftForAdminQuery, AdminGiftDto>
{
    public async Task<Result<AdminGiftDto>> Handle(GetGiftForAdminQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var gift = await gifts.GetAsync(request.GiftId, cancellationToken).ConfigureAwait(false);
        return gift is null ? GiftErrors.NotFound : await views.ToDtoAsync(gift, cancellationToken).ConfigureAwait(false);
    }
}
