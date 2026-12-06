using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Domain.Categories;
using Qonaqet.Domain.Ledger;
using Qonaqet.Domain.Social;
using Qonaqet.Domain.Users;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Admin.Queries.ListPools;

/// <summary>
/// Admin üçün hovuz: əməliyyat balansı (Mongo), rezerv, istifadə oluna bilən hissə və ledger balansı (Postgres) ilə canlı fərq.
/// Ledger-də hovuz hesabı rezervdən kənar məbləği saxlayır, ona görə müqayisə <see cref="AvailableQepik"/> ilədir.
/// </summary>
public sealed record AdminPoolDto(
    Guid Id,
    Guid CategoryId,
    string CategoryName,
    Guid? CampaignId,
    string? CampaignTitle,
    CampaignStatus? CampaignStatus,
    long BalanceQepik,
    long ReservedQepik,
    long AvailableQepik,
    long LedgerQepik,
    long DifferenceQepik);

/// <summary><c>GET admin/pools</c>: bütün hovuzlar — əvvəl default hovuzlar (kateqoriya adına görə), sonra kampaniya hovuzları.</summary>
[RequiresRole(RoleNames.Admin)]
public sealed record ListPoolsForAdminQuery : IQuery<IReadOnlyList<AdminPoolDto>>;

public sealed class ListPoolsForAdminHandler(IPoolRepository pools, ICategoryRepository categories, ICampaignRepository campaigns, ILedgerRepository ledger)
    : IQueryHandler<ListPoolsForAdminQuery, IReadOnlyList<AdminPoolDto>>
{
    public async Task<Result<IReadOnlyList<AdminPoolDto>>> Handle(ListPoolsForAdminQuery request, CancellationToken cancellationToken)
    {
        var all = await pools.ListAllAsync(cancellationToken).ConfigureAwait(false);
        var balances = await ledger.BalancesAsync(LedgerAccountType.Pool, cancellationToken).ConfigureAwait(false);
        var categoryNames = new Dictionary<CategoryId, string>();
        var result = new List<AdminPoolDto>(all.Count);
        foreach (var pool in all)
        {
            if (!categoryNames.TryGetValue(pool.CategoryId, out var categoryName))
            {
                categoryName = (await categories.GetAsync(pool.CategoryId, cancellationToken).ConfigureAwait(false))?.Name ?? "—";
                categoryNames[pool.CategoryId] = categoryName;
            }

            Campaign? campaign = pool.CampaignId is { } campaignId
                ? await campaigns.GetAsync(Domain.Social.CampaignId.From(campaignId), cancellationToken).ConfigureAwait(false)
                : null;
            var available = pool.BalanceQepik - pool.ReservedQepik;
            var inLedger = balances.GetValueOrDefault(pool.Id.Value);
            result.Add(new AdminPoolDto(
                pool.Id.Value, pool.CategoryId.Value, categoryName, pool.CampaignId, campaign?.Title, campaign?.Status,
                pool.BalanceQepik, pool.ReservedQepik, available, inLedger, available - inLedger));
        }

        return result
            .OrderBy(p => p.CampaignId is null ? 0 : 1)
            .ThenBy(p => p.CategoryName, StringComparer.CurrentCulture)
            .ThenBy(p => p.CampaignTitle, StringComparer.CurrentCulture)
            .ToList();
    }
}
