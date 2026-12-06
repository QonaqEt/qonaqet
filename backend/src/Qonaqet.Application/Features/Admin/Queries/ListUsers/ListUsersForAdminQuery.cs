using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Common;
using Qonaqet.Application.Common.Errors;
using Qonaqet.Domain.Users;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Admin.Queries.ListUsers;

/// <summary>Admin görünüşü: hesab, rollar, blok və silinmə vəziyyəti. Təsdiq sənədləri və FIN burada yoxdur.</summary>
public sealed record AdminUserDto(
    Guid Id,
    string Email,
    string? FirstName,
    string? LastName,
    IReadOnlyList<Role> Roles,
    bool IsBlocked,
    string? BlockReason,
    Guid? BusinessId,
    Guid? CorporateId,
    Guid? BrandId,
    int VerifiedCategoryCount,
    DateTimeOffset CreatedAt,
    bool IsDeleted,
    DateTimeOffset? DeletedAt,
    string? DeleteReason);

/// <summary><c>GET admin/users?query=&amp;includeDeleted=</c>: email-in əvvəli və ya ID ilə axtarış, ən yenilər əvvəl.</summary>
[RequiresRole(RoleNames.Admin)]
public sealed record ListUsersForAdminQuery(string? Query, bool IncludeDeleted, int? Page, int? PageSize) : IQuery<PagedResult<AdminUserDto>>;

/// <summary><c>GET admin/users/{id}</c> (silinmiş hesab da).</summary>
[RequiresRole(RoleNames.Admin)]
public sealed record GetUserForAdminQuery(UserId UserId) : IQuery<AdminUserDto>;

public static class AdminUserMapping
{
    public static AdminUserDto ToAdminDto(this User user)
    {
        ArgumentNullException.ThrowIfNull(user);
        return new AdminUserDto(
            user.Id.Value, user.Email, user.FirstName, user.LastName, user.Roles, user.IsBlocked, user.BlockReason, user.BusinessId, user.CorporateId,
            user.BrandId, user.VerifiedCategories.Count, user.CreatedAt, user.IsDeleted, user.DeletedAt, user.DeleteReason);
    }
}

public sealed class ListUsersForAdminHandler(IUserRepository users) : IQueryHandler<ListUsersForAdminQuery, PagedResult<AdminUserDto>>
{
    public async Task<Result<PagedResult<AdminUserDto>>> Handle(ListUsersForAdminQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var page = await users.ListForAdminAsync(request.Query, request.IncludeDeleted, PageRequest.Of(request.Page, request.PageSize), cancellationToken)
            .ConfigureAwait(false);
        return new PagedResult<AdminUserDto>([.. page.Items.Select(u => u.ToAdminDto())], page.Total);
    }
}

public sealed class GetUserForAdminHandler(IUserRepository users) : IQueryHandler<GetUserForAdminQuery, AdminUserDto>
{
    public async Task<Result<AdminUserDto>> Handle(GetUserForAdminQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var user = await users.GetIncludingDeletedAsync(request.UserId, cancellationToken).ConfigureAwait(false);
        return user is null ? AuthErrors.UserNotFound : user.ToAdminDto();
    }
}
