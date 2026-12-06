using System.Globalization;
using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Common.Errors;
using Qonaqet.Domain.Corporate;
using Qonaqet.Domain.Social;
using Qonaqet.Domain.Users;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;
using Qonaqet.SharedKernel.Validation;

namespace Qonaqet.Application.Features.Admin.Commands.DepositPool;

/// <summary>
/// <c>POST admin/pools/{id}/deposits</c>: bank köçürməsi ilə gələn ianəni (məs. şirkətin CSR köçürməsi) hovuza əl ilə yazır. Bir Mongo
/// tranzaksiyasında: təsdiqlənmiş ianə (bank referansı ilə), hovuz balansı, kampaniya hovuzunda <c>raisedQepik</c>, outbox-da
/// <see cref="PoolDepositRecorded"/> (→ ledger <c>PoolDeposit</c>) və audit. Ianə adlı və ya anonim göstərilir, şirkətə bağlana bilər.
/// </summary>
[RequiresRole(RoleNames.Admin)]
public sealed record DepositPoolCommand(
    PoolId PoolId, long AmountQepik, string BankReference, Guid? CorporateId, DonorDisplay DonorDisplay, string? DonorName)
    : ICommand<PoolDepositDto>, IIdempotentCommand;

public sealed record PoolDepositDto(Guid DonationId, Guid PoolId, long AmountQepik, string BankReference, DateTimeOffset CreatedAt);

public sealed class DepositPoolValidator : Validator<DepositPoolCommand>
{
    /// <summary>Bir depozitin yuxarı həddi: 1 000 000 AZN (yazı səhvinə qarşı).</summary>
    public const long MaxAmountQepik = 100_000_000;

    public DepositPoolValidator()
    {
        RuleFor(x => x.AmountQepik).InRange(1, MaxAmountQepik);
        RuleFor<string?>(x => x.BankReference).NotEmpty().MaxLength(100);
        RuleFor<string?>(x => x.DonorName).MaxLength(100);
        RuleFor<string?>(x => x.DonorName).NotEmpty().When(x => x.DonorDisplay == DonorDisplay.Named);
    }
}

public sealed class DepositPoolHandler(
    IPoolRepository pools, IPoolDonationRepository donations, ICampaignRepository campaigns, ICorporateRepository corporates, IOutbox outbox,
    ICurrentUser currentUser, IClock clock)
    : ICommandHandler<DepositPoolCommand, PoolDepositDto>
{
    public async Task<Result<PoolDepositDto>> Handle(DepositPoolCommand request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var pool = await pools.GetAsync(request.PoolId, cancellationToken).ConfigureAwait(false);
        if (pool is null)
        {
            return DonationErrors.PoolNotFound;
        }

        if (pool.CampaignId is { } campaignId)
        {
            // Bitmiş kampaniyanın qalığı artıq default hovuza köçüb: ora yazmaq pulu "itirərdi".
            var campaign = await campaigns.GetAsync(CampaignId.From(campaignId), cancellationToken).ConfigureAwait(false);
            if (campaign is not { Status: CampaignStatus.Active })
            {
                return DonationErrors.CampaignNotActive;
            }
        }

        if (request.CorporateId is { } corporateId
            && await corporates.GetAsync(Domain.Corporate.CorporateId.From(corporateId), cancellationToken).ConfigureAwait(false) is null)
        {
            return CorporateErrors.NotFound;
        }

        var now = clock.UtcNow;
        var donation = PoolDonation.Pledge(
            pool.Id, pool.CampaignId, request.AmountQepik, request.DonorDisplay, request.DonorName, donorUserId: null, request.CorporateId, now);
        donation.RecordBankTransfer(request.BankReference, now);
        await donations.AddAsync(donation, cancellationToken).ConfigureAwait(false);
        var confirmed = await donations.ConfirmAsync(donation.Id, now, cancellationToken).ConfigureAwait(false);
        if (confirmed is not { Status: PoolDonationStatus.Confirmed })
        {
            throw new InvalidOperationException($"Ianə {donation.Id.Value} təsdiqlənmədi.");
        }

        await outbox.AddAsync(
            [new AuditRecorded(now, currentUser.ActorId, "User", PoolAuditActions.ManualDeposit, nameof(Pool), pool.Id.Value,
                new Dictionary<string, string?>
                {
                    ["donationId"] = donation.Id.Value.ToString(),
                    ["amountQepik"] = request.AmountQepik.ToString(CultureInfo.InvariantCulture),
                    ["bankReference"] = donation.BankReference,
                    ["corporateId"] = request.CorporateId?.ToString(),
                })],
            cancellationToken).ConfigureAwait(false);
        return new PoolDepositDto(donation.Id.Value, pool.Id.Value, donation.AmountQepik, donation.BankReference!, now);
    }
}
