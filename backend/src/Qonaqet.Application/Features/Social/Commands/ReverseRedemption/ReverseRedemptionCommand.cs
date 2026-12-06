using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Features.Businesses.Common;
using Qonaqet.Application.Features.Social.Common;
using Qonaqet.Domain.Businesses;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Social.Commands.ReverseRedemption;

/// <summary>
/// <c>POST business/{businessId}/redemptions/{redemptionId}/reverse</c> (E17-T04): işçi öz təhvilini 15 dəqiqə ərzində geri alır — Partner API ilə
/// eyni qaydalar (<see cref="RedemptionReversal"/>): hədiyyədə qalıq bərpa olunur, claim yenidən rezerv olur; ledger və xal tərs yazılarla düzəlir.
/// Başqasının təhvili və başqa biznesin təhvili "tapılmadı" sayılır.
/// </summary>
[RequiresActiveAccount]
public sealed record ReverseRedemptionCommand(BusinessId BusinessId, Guid RedemptionId) : ICommand<ReversedRedemption>, INonTransactionalCommand;

public sealed class ReverseRedemptionHandler(BusinessAccess access, RedemptionReversal reversal, ICurrentUser currentUser)
    : ICommandHandler<ReverseRedemptionCommand, ReversedRedemption>
{
    public async Task<Result<ReversedRedemption>> Handle(ReverseRedemptionCommand request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var grant = await access.RequireAsync(request.BusinessId, BusinessPermission.Operate, cancellationToken).ConfigureAwait(false);
        if (grant.IsFailure)
        {
            return grant.Error;
        }

        var actorId = currentUser.ActorId ?? throw new InvalidOperationException("Autentifikasiya olunmuş aktor gözlənilirdi.");
        var businessId = request.BusinessId.Value;
        return await reversal.ReverseAsync(request.RedemptionId, actorId, id => id == businessId, cancellationToken).ConfigureAwait(false);
    }
}
