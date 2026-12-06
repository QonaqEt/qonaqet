using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Qonaqet.Application.Common;
using Qonaqet.Application.Features.Admin.Commands.RestoreUser;
using Qonaqet.Application.Features.Admin.Queries.ListUsers;
using Qonaqet.Application.Features.Admin.Commands.BlockUser;
using Qonaqet.Application.Features.Admin.Commands.SetUserRoles;
using Qonaqet.Domain.Users;
using Qonaqet.Infrastructure.Web;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Api.Controllers;

/// <summary>Admin: istifadəçilərin idarəsi. Rol tələbi əmrin özündədir (<c>[RequiresRole(Admin)]</c>), controller-də deyil.</summary>
[ApiController]
[Route("api/v1/admin/users")]
public sealed class AdminUsersController(ISender sender) : ControllerBase
{
    /// <summary><c>query</c>: email-in əvvəli və ya istifadəçi ID-si; <c>includeDeleted</c> silinmiş hesabları da göstərir.</summary>
    [HttpGet]
    [ProducesResponseType<PagedResult<AdminUserDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> List(
        [FromQuery] string? query, [FromQuery] bool includeDeleted, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken) =>
        (await sender.Send(new ListUsersForAdminQuery(query, includeDeleted, page, pageSize), cancellationToken)).ToActionResult();

    [HttpGet("{id:guid}")]
    [ProducesResponseType<AdminUserDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken) =>
        (await sender.Send(new GetUserForAdminQuery(UserId.From(id)), cancellationToken)).ToActionResult();

    /// <summary>Silinmiş hesabın bərpası (email başqa aktiv hesabdadırsa <c>409 email_taken</c>).</summary>
    [HttpPost("{id:guid}/restore")]
    [ProducesResponseType<AdminUserDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Restore(Guid id, CancellationToken cancellationToken) =>
        (await sender.Send(new RestoreUserCommand(UserId.From(id)), cancellationToken)).ToActionResult();

    [HttpPut("{id:guid}/roles")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> SetRoles(Guid id, SetRolesRequest request, CancellationToken cancellationToken) =>
        (await sender.Send(new SetUserRolesCommand(UserId.From(id), request.Roles), cancellationToken)).ToActionResult();

    [HttpPost("{id:guid}/block")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Block(Guid id, BlockRequest request, CancellationToken cancellationToken) =>
        (await sender.Send(new BlockUserCommand(UserId.From(id), request.Reason), cancellationToken)).ToActionResult();

    [HttpPost("{id:guid}/unblock")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Unblock(Guid id, CancellationToken cancellationToken) =>
        (await sender.Send(new UnblockUserCommand(UserId.From(id)), cancellationToken)).ToActionResult();

    public sealed record BlockRequest(string Reason);

    public sealed record SetRolesRequest(IReadOnlyList<Role> Roles);
}
