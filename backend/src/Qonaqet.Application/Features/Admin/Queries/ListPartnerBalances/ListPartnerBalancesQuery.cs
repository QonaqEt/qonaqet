using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Domain.Ledger;
using Qonaqet.Domain.Users;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Admin.Queries.ListPartnerBalances;

/// <summary>Partnyor (issuer) client-in prepaid balansı: ledger-də <c>PartnerClient</c> hesabının cəmi.</summary>
public sealed record PartnerBalanceDto(Guid ClientId, long BalanceQepik);

/// <summary><c>GET admin/integration-clients/balances</c>: sıfırdan fərqli balanslar.</summary>
[RequiresRole(RoleNames.Admin)]
public sealed record ListPartnerBalancesQuery : IQuery<IReadOnlyList<PartnerBalanceDto>>;

public sealed class ListPartnerBalancesHandler(ILedgerRepository ledger) : IQueryHandler<ListPartnerBalancesQuery, IReadOnlyList<PartnerBalanceDto>>
{
    public async Task<Result<IReadOnlyList<PartnerBalanceDto>>> Handle(ListPartnerBalancesQuery request, CancellationToken cancellationToken)
    {
        var balances = await ledger.BalancesAsync(LedgerAccountType.PartnerClient, cancellationToken).ConfigureAwait(false);
        return Result<IReadOnlyList<PartnerBalanceDto>>.Success([.. balances.Select(b => new PartnerBalanceDto(b.Key, b.Value))]);
    }
}
