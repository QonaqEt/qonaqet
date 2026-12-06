using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Common;
using Qonaqet.Application.Common.Errors;
using Qonaqet.Application.Features.Corporate.Common;
using Qonaqet.Domain.Corporate;
using Qonaqet.Domain.Users;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Admin.Queries.ListCorporateOrders;

/// <summary>Admin üçün korporativ sifariş: sifariş + şirkətin adı. Alıcıların siyahısı burada yoxdur.</summary>
public sealed record AdminCorporateOrderDto(CorporateOrderDto Order, Guid CorporateId, string CorporateName);

/// <summary><c>GET admin/corporate-orders?status=</c>: bütün şirkətlərin sifarişləri (bank köçürməsini gözləyənlər <c>AwaitingPayment</c>).</summary>
[RequiresRole(RoleNames.Admin)]
public sealed record ListCorporateOrdersForAdminQuery(CorporateOrderStatus? Status, int? Page, int? PageSize) : IQuery<PagedResult<AdminCorporateOrderDto>>;

/// <summary><c>GET admin/corporate-orders/{id}</c>.</summary>
[RequiresRole(RoleNames.Admin)]
public sealed record GetCorporateOrderForAdminQuery(CorporateGiftOrderId OrderId) : IQuery<AdminCorporateOrderDto>;

public sealed class ListCorporateOrdersForAdminHandler(ICorporateGiftOrderRepository orders, ICorporateRepository corporates)
    : IQueryHandler<ListCorporateOrdersForAdminQuery, PagedResult<AdminCorporateOrderDto>>
{
    public async Task<Result<PagedResult<AdminCorporateOrderDto>>> Handle(ListCorporateOrdersForAdminQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var page = await orders.ListForAdminAsync(request.Status, PageRequest.Of(request.Page, request.PageSize), cancellationToken).ConfigureAwait(false);
        var names = new Dictionary<CorporateId, string>();
        var items = new List<AdminCorporateOrderDto>(page.Items.Count);
        foreach (var order in page.Items)
        {
            if (!names.TryGetValue(order.CorporateId, out var name))
            {
                name = (await corporates.GetAsync(order.CorporateId, cancellationToken).ConfigureAwait(false))?.Name ?? "—";
                names[order.CorporateId] = name;
            }

            items.Add(new AdminCorporateOrderDto(order.ToDto(), order.CorporateId.Value, name));
        }

        return new PagedResult<AdminCorporateOrderDto>(items, page.Total);
    }
}

public sealed class GetCorporateOrderForAdminHandler(ICorporateGiftOrderRepository orders, ICorporateRepository corporates)
    : IQueryHandler<GetCorporateOrderForAdminQuery, AdminCorporateOrderDto>
{
    public async Task<Result<AdminCorporateOrderDto>> Handle(GetCorporateOrderForAdminQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var order = await orders.GetAsync(request.OrderId, cancellationToken).ConfigureAwait(false);
        if (order is null)
        {
            return CorporateErrors.OrderNotFound;
        }

        var corporate = await corporates.GetAsync(order.CorporateId, cancellationToken).ConfigureAwait(false);
        return new AdminCorporateOrderDto(order.ToDto(), order.CorporateId.Value, corporate?.Name ?? "—");
    }
}
