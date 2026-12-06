using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Common.Errors;
using Qonaqet.Application.Features.Admin.Queries.ListUsers;
using Qonaqet.Domain.Users;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Admin.Commands.RestoreUser;

/// <summary>
/// <c>POST admin/users/{id}/restore</c>: silinmiş hesab bərpa olunur (giriş yenidən açılır). Həmin email ilə artıq yeni aktiv hesab varsa
/// (partial unikal indeks email-in təkrar istifadəsinə icazə verir) bərpa olunmur: <c>email_taken</c>. Audit log-a <c>Restore</c> yazılır.
/// </summary>
[RequiresRole(RoleNames.Admin)]
public sealed record RestoreUserCommand(UserId UserId) : ICommand<AdminUserDto>;

public sealed class RestoreUserHandler(IUserRepository users, ICurrentUser currentUser) : ICommandHandler<RestoreUserCommand, AdminUserDto>
{
    public async Task<Result<AdminUserDto>> Handle(RestoreUserCommand request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var user = await users.GetIncludingDeletedAsync(request.UserId, cancellationToken).ConfigureAwait(false);
        if (user is null)
        {
            return AuthErrors.UserNotFound;
        }

        if (!user.IsDeleted)
        {
            return AuthErrors.UserNotDeleted;
        }

        if (await users.GetByEmailAsync(user.Email, cancellationToken).ConfigureAwait(false) is not null)
        {
            return AuthErrors.EmailTaken;
        }

        await users.RestoreAsync(user.Id, currentUser.ActorId, cancellationToken).ConfigureAwait(false);
        var restored = await users.GetAsync(user.Id, cancellationToken).ConfigureAwait(false) ?? user;
        return restored.ToAdminDto();
    }
}
