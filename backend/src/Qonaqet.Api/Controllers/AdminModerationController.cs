using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Common;
using Qonaqet.Application.Features.Admin.Commands.ReviewReport;
using Qonaqet.Application.Features.Admin.Queries.AdminLogs;
using Qonaqet.Application.Features.Admin.Queries.ListReports;
using Qonaqet.Application.Features.Monitoring;
using Qonaqet.Application.Features.Monitoring.Queries.GetMonitoringStatus;
using Qonaqet.Domain.Moderation;
using Qonaqet.Infrastructure.Web;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Api.Controllers;

/// <summary>Admin: şikayətlərin moderasiyası, audit log, fon işləri (<c>job_runs</c>) və monitorinq.</summary>
[ApiController]
[Route("api/v1/admin")]
public sealed class AdminModerationController(ISender sender) : ControllerBase
{
    [HttpGet("reports")]
    [ProducesResponseType<PagedResult<AdminReportDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Reports([FromQuery] ReportStatus? status, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken) =>
        (await sender.Send(new ListReportsForAdminQuery(status, page, pageSize), cancellationToken)).ToActionResult();

    /// <summary>Tədbir görüldü (bloklama/dayandırma ayrıca edilir).</summary>
    [HttpPost("reports/{id:guid}/resolve")]
    [ProducesResponseType<AdminReportDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Resolve(Guid id, ReviewRequest? request, CancellationToken cancellationToken) =>
        (await sender.Send(new ReviewReportCommand(ReportId.From(id), ReportStatus.Resolved, request?.Note), cancellationToken)).ToActionResult();

    /// <summary>Əsassız sayıldı.</summary>
    [HttpPost("reports/{id:guid}/dismiss")]
    [ProducesResponseType<AdminReportDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Dismiss(Guid id, ReviewRequest? request, CancellationToken cancellationToken) =>
        (await sender.Send(new ReviewReportCommand(ReportId.From(id), ReportStatus.Dismissed, request?.Note), cancellationToken)).ToActionResult();

    [HttpGet("audit-logs")]
    [ProducesResponseType<PagedResult<AuditLogDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> AuditLogs(
        [FromQuery] string? entityType, [FromQuery] Guid? entityId, [FromQuery] Guid? actorId, [FromQuery] string? action,
        [FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken) =>
        (await sender.Send(new ListAuditLogQuery(new AuditLogFilter(entityType, entityId, actorId, action, from, to), page, pageSize), cancellationToken))
            .ToActionResult();

    [HttpGet("jobs")]
    [ProducesResponseType<IReadOnlyList<JobSummaryDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Jobs(CancellationToken cancellationToken) =>
        (await sender.Send(new GetJobSummariesQuery(), cancellationToken)).ToActionResult();

    [HttpGet("jobs/runs")]
    [ProducesResponseType<PagedResult<JobRunDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> JobRuns(
        [FromQuery] string? jobName, [FromQuery] string? status, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken) =>
        (await sender.Send(new ListJobRunsQuery(jobName, status, page, pageSize), cancellationToken)).ToActionResult();

    [HttpGet("monitoring")]
    [ProducesResponseType<MonitoringStatusDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Monitoring(CancellationToken cancellationToken) =>
        (await sender.Send(new GetMonitoringStatusQuery(), cancellationToken)).ToActionResult();

    public sealed record ReviewRequest(string? Note);
}
