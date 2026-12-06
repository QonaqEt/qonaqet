using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Common;
using Qonaqet.Application.Features.Payments.Common;
using Qonaqet.Domain.Payments;
using Qonaqet.Domain.Users;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Admin.Queries.ListPayments;

/// <summary>Admin ödəniş siyahısının sətri (refundlar ödənişin öz səhifəsindədir: <c>GET admin/payments/{id}</c>).</summary>
public sealed record AdminPaymentRowDto(PaymentDto Payment, string Provider, string ProviderOrderId, Guid? PayerUserId, Guid? CorporateId, Guid? PartnerClientId);

public sealed record AdminRefundRowDto(RefundDto Refund, Guid PaymentId, string? FailureReason);

/// <summary><c>GET admin/payments?status=&amp;purpose=</c>.</summary>
[RequiresRole(RoleNames.Admin)]
public sealed record ListPaymentsForAdminQuery(PaymentStatus? Status, PaymentPurpose? Purpose, int? Page, int? PageSize) : IQuery<PagedResult<AdminPaymentRowDto>>;

/// <summary><c>GET admin/refunds?status=</c>.</summary>
[RequiresRole(RoleNames.Admin)]
public sealed record ListRefundsForAdminQuery(RefundStatus? Status, int? Page, int? PageSize) : IQuery<PagedResult<AdminRefundRowDto>>;

public sealed class ListPaymentsForAdminHandler(IPaymentRepository payments) : IQueryHandler<ListPaymentsForAdminQuery, PagedResult<AdminPaymentRowDto>>
{
    public async Task<Result<PagedResult<AdminPaymentRowDto>>> Handle(ListPaymentsForAdminQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var page = await payments.ListForAdminAsync(request.Status, request.Purpose, PageRequest.Of(request.Page, request.PageSize), cancellationToken)
            .ConfigureAwait(false);
        return new PagedResult<AdminPaymentRowDto>(
            [.. page.Items.Select(p => new AdminPaymentRowDto(p.ToDto(), p.Provider, p.ProviderOrderId, p.PayerUserId, p.CorporateId, p.PartnerClientId))],
            page.Total);
    }
}

public sealed class ListRefundsForAdminHandler(IPaymentRepository payments) : IQueryHandler<ListRefundsForAdminQuery, PagedResult<AdminRefundRowDto>>
{
    public async Task<Result<PagedResult<AdminRefundRowDto>>> Handle(ListRefundsForAdminQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var page = await payments.ListRefundsForAdminAsync(request.Status, PageRequest.Of(request.Page, request.PageSize), cancellationToken).ConfigureAwait(false);
        return new PagedResult<AdminRefundRowDto>([.. page.Items.Select(r => new AdminRefundRowDto(r.ToDto(), r.PaymentId.Value, r.FailureReason))], page.Total);
    }
}
