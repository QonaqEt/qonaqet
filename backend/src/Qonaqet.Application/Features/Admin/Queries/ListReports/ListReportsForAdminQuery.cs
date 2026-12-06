using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Common;
using Qonaqet.Domain.Businesses;
using Qonaqet.Domain.Moderation;
using Qonaqet.Domain.Users;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Admin.Queries.ListReports;

/// <summary>Admin üçün şikayət: şikayətçi və hədəf (biznesin adı və ya istifadəçinin emaili) yalnız admin görünüşündədir.</summary>
public sealed record AdminReportDto(
    Guid Id,
    Guid ReporterUserId,
    string? ReporterEmail,
    ReportTargetType TargetType,
    Guid TargetId,
    string? TargetName,
    string? RefType,
    Guid? RefId,
    string Reason,
    ReportStatus Status,
    DateTimeOffset CreatedAt,
    string? ReviewNote,
    DateTimeOffset? ReviewedAt);

/// <summary><c>GET admin/reports?status=</c>: moderasiya növbəsi, köhnələr əvvəl.</summary>
[RequiresRole(RoleNames.Admin)]
public sealed record ListReportsForAdminQuery(ReportStatus? Status, int? Page, int? PageSize) : IQuery<PagedResult<AdminReportDto>>;

/// <summary>Şikayətin admin görünüşünü qurur (şikayətçinin emaili, hədəfin adı).</summary>
public sealed class AdminReportViews(IUserRepository users, IBusinessRepository businesses)
{
    public async Task<AdminReportDto> ToDtoAsync(Report report, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(report);
        var reporter = await users.GetAsync(UserId.From(report.ReporterUserId), cancellationToken).ConfigureAwait(false);
        var target = report.TargetType == ReportTargetType.Business
            ? (await businesses.GetAsync(BusinessId.From(report.TargetId), cancellationToken).ConfigureAwait(false))?.Name
            : (await users.GetAsync(UserId.From(report.TargetId), cancellationToken).ConfigureAwait(false))?.Email;
        return new AdminReportDto(
            report.Id.Value, report.ReporterUserId, reporter?.Email, report.TargetType, report.TargetId, target, report.RefType, report.RefId, report.Reason,
            report.Status, report.CreatedAt, report.ReviewNote, report.ReviewedAt);
    }
}

public sealed class ListReportsForAdminHandler(IReportRepository reports, AdminReportViews views)
    : IQueryHandler<ListReportsForAdminQuery, PagedResult<AdminReportDto>>
{
    public async Task<Result<PagedResult<AdminReportDto>>> Handle(ListReportsForAdminQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var page = await reports.ListForAdminAsync(request.Status, PageRequest.Of(request.Page, request.PageSize), cancellationToken).ConfigureAwait(false);
        var items = new List<AdminReportDto>(page.Items.Count);
        foreach (var report in page.Items)
        {
            items.Add(await views.ToDtoAsync(report, cancellationToken).ConfigureAwait(false));
        }

        return new PagedResult<AdminReportDto>(items, page.Total);
    }
}
