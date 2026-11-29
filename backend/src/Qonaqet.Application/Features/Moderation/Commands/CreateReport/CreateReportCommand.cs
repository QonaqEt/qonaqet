using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Common.Errors;
using Qonaqet.Domain.Businesses;
using Qonaqet.Domain.Moderation;
using Qonaqet.Domain.Users;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;
using Qonaqet.SharedKernel.Validation;

namespace Qonaqet.Application.Features.Moderation.Commands.CreateReport;

/// <summary>
/// <c>POST reports</c>: istifadəçi biznes və ya istifadəçi haqqında şikayət edir. Cavab yalnız şikayətin özüdür — hədəf haqqında heç bir şəxsi
/// məlumat qaytarılmır. Gündə ən çox <see cref="CreateReportHandler.DailyLimit"/> şikayət.
/// </summary>
[RequiresActiveAccount]
public sealed record CreateReportCommand(ReportTargetType TargetType, Guid TargetId, string Reason, string? RefType = null, Guid? RefId = null)
    : ICommand<ReportDto>;

public sealed record ReportDto(ReportId Id, ReportTargetType TargetType, ReportStatus Status, DateTimeOffset CreatedAt);

public sealed class CreateReportValidator : Validator<CreateReportCommand>
{
    public CreateReportValidator()
    {
        Rule("targetType", x => Enum.IsDefined(x.TargetType), "report_target_invalid", "Şikayətin hədəfi düzgün deyil.");
        Rule("targetId", x => x.TargetId != Guid.Empty, "report_target_invalid", "Şikayətin hədəfi düzgün deyil.");
        Rule(
            "reason",
            x => Report.IsValidReason(x.Reason),
            "reason_invalid",
            $"Səbəbi {Report.ReasonMinLength}–{Report.ReasonMaxLength} simvolla yazın.");
        Rule("refType", x => x.RefType is null || x.RefType.Length <= Report.RefTypeMaxLength, "ref_invalid", "Kontekst düzgün deyil.");
    }
}

public sealed class CreateReportHandler(
    IReportRepository reports, IBusinessRepository businesses, IUserRepository users, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<CreateReportCommand, ReportDto>
{
    public const int DailyLimit = 10;

    public async Task<Result<ReportDto>> Handle(CreateReportCommand request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var reporter = currentUser.ActorId ?? throw new InvalidOperationException("Autentifikasiya olunmuş aktor gözlənilirdi.");
        if (request.TargetType == ReportTargetType.User && request.TargetId == reporter)
        {
            return ModerationErrors.SelfReport;
        }

        var exists = request.TargetType switch
        {
            ReportTargetType.Business => await businesses.GetAsync(BusinessId.From(request.TargetId), cancellationToken).ConfigureAwait(false) is not null,
            ReportTargetType.User => await users.GetAsync(UserId.From(request.TargetId), cancellationToken).ConfigureAwait(false) is not null,
            _ => false,
        };
        if (!exists)
        {
            return ModerationErrors.TargetNotFound;
        }

        var now = clock.UtcNow;
        if (await reports.CountByReporterSinceAsync(reporter, now.AddDays(-1), cancellationToken).ConfigureAwait(false) >= DailyLimit)
        {
            return ModerationErrors.DailyLimit;
        }

        var report = Report.Submit(reporter, request.TargetType, request.TargetId, request.RefType, request.RefId, request.Reason, now);
        await reports.AddAsync(report, cancellationToken).ConfigureAwait(false);
        return new ReportDto(report.Id, report.TargetType, report.Status, report.CreatedAt);
    }
}
