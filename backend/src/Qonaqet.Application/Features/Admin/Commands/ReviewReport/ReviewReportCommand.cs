using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Common.Errors;
using Qonaqet.Application.Features.Admin.Queries.ListReports;
using Qonaqet.Domain.Moderation;
using Qonaqet.Domain.Users;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;
using Qonaqet.SharedKernel.Validation;

namespace Qonaqet.Application.Features.Admin.Commands.ReviewReport;

/// <summary>
/// <c>POST admin/reports/{id}/resolve</c> və <c>/dismiss</c>: admin qərarı (qeydlə), audit log-a yazılır. Tədbirin özü (bloklama, dayandırma)
/// istifadəçi/biznes bölməsindəki ayrı əmrlərlədir. Şikayətçiyə və hədəfə heç nə göstərilmir.
/// </summary>
[RequiresRole(RoleNames.Admin)]
public sealed record ReviewReportCommand(ReportId ReportId, ReportStatus Decision, string? Note) : ICommand<AdminReportDto>;

public sealed class ReviewReportValidator : Validator<ReviewReportCommand>
{
    public ReviewReportValidator()
    {
        RuleFor(x => x.Decision).Must(d => d is ReportStatus.Resolved or ReportStatus.Dismissed, "decision_invalid", "Qərar düzgün deyil.");
        RuleFor<string?>(x => x.Note).MaxLength(Report.ReviewNoteMaxLength);
    }
}

public sealed class ReviewReportHandler(IReportRepository reports, AdminReportViews views, IOutbox outbox, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<ReviewReportCommand, AdminReportDto>
{
    public async Task<Result<AdminReportDto>> Handle(ReviewReportCommand request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var report = await reports.GetAsync(request.ReportId, cancellationToken).ConfigureAwait(false);
        if (report is null)
        {
            return ModerationErrors.NotFound;
        }

        var adminId = currentUser.ActorId ?? throw new InvalidOperationException("Admin istifadəçisi yoxdur.");
        var now = clock.UtcNow;
        if (!report.Review(request.Decision, request.Note, adminId, now) || !await reports.TryReplaceOpenAsync(report, cancellationToken).ConfigureAwait(false))
        {
            return ModerationErrors.AlreadyReviewed;
        }

        await outbox.AddAsync(
            [new AuditRecorded(now, adminId, "User", request.Decision == ReportStatus.Resolved ? ReportAuditActions.Resolve : ReportAuditActions.Dismiss,
                nameof(Report), report.Id.Value, new Dictionary<string, string?> { ["note"] = report.ReviewNote })],
            cancellationToken).ConfigureAwait(false);
        return await views.ToDtoAsync(report, cancellationToken).ConfigureAwait(false);
    }
}
