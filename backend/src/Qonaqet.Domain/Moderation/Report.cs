using Qonaqet.SharedKernel;

namespace Qonaqet.Domain.Moderation;

public readonly record struct ReportId(Guid Value) : IStronglyTypedId<ReportId>
{
    public static ReportId From(Guid value) => new(value);
}

public enum ReportTargetType
{
    Business,
    User,
}

public enum ReportStatus
{
    /// <summary>Moderasiya gözləyir.</summary>
    Open,

    /// <summary>Admin baxıb, tədbir görülüb.</summary>
    Resolved,

    /// <summary>Admin baxıb, əsassız sayılıb.</summary>
    Dismissed,
}

/// <summary>
/// Şikayət (<c>reports</c>): istifadəçi biznes və ya istifadəçi haqqında. Hədəfə heç vaxt göstərilmir; admin moderasiyası E18-dədir.
/// <see cref="RefType"/>/<see cref="RefId"/> isteğe bağlı kontekstdir (məs. hədiyyə və ya claim).
/// </summary>
public sealed class Report : AggregateRoot<ReportId>
{
    public const int ReasonMinLength = 5;

    public const int ReasonMaxLength = 1000;

    public const int RefTypeMaxLength = 40;

    private Report(ReportId id, DateTimeOffset createdAt, Guid? createdBy)
        : base(id, createdAt, createdBy)
    {
    }

    private Report()
    {
    }

    public Guid ReporterUserId { get; private set; }

    public ReportTargetType TargetType { get; private set; }

    public Guid TargetId { get; private set; }

    public string? RefType { get; private set; }

    public Guid? RefId { get; private set; }

    public string Reason { get; private set; } = string.Empty;

    public ReportStatus Status { get; private set; }

    /// <summary>Admin-in qərarı haqqında qeyd (moderasiya, E18-T05); şikayətçiyə göstərilmir.</summary>
    public string? ReviewNote { get; private set; }

    public Guid? ReviewedBy { get; private set; }

    public DateTimeOffset? ReviewedAt { get; private set; }

    public const int ReviewNoteMaxLength = 1000;

    /// <summary>Admin baxdı: <c>Open</c> → <c>Resolved</c> (tədbir görüldü) və ya <c>Dismissed</c> (əsassız). Təkrar qərar <c>false</c>.</summary>
    public bool Review(ReportStatus decision, string? note, Guid adminId, DateTimeOffset at)
    {
        if (decision == ReportStatus.Open || !Enum.IsDefined(decision))
        {
            throw new ArgumentOutOfRangeException(nameof(decision));
        }

        if (note is { Length: > ReviewNoteMaxLength })
        {
            throw new ArgumentException("Qeyd çox uzundur.", nameof(note));
        }

        if (Status != ReportStatus.Open)
        {
            return false;
        }

        Status = decision;
        ReviewNote = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        ReviewedBy = Guard.NotEmpty(adminId);
        ReviewedAt = Guard.Utc(at);
        MarkUpdated(at, adminId);
        return true;
    }

    public static bool IsValidReason(string? reason) =>
        reason is not null && reason.Trim().Length is >= ReasonMinLength and <= ReasonMaxLength;

    public static Report Submit(Guid reporterUserId, ReportTargetType targetType, Guid targetId, string? refType, Guid? refId, string reason, DateTimeOffset at)
    {
        if (!IsValidReason(reason))
        {
            throw new ArgumentException("Şikayətin səbəbi düzgün deyil.", nameof(reason));
        }

        if (refType is { Length: > RefTypeMaxLength })
        {
            throw new ArgumentException("Kontekst növü çox uzundur.", nameof(refType));
        }

        return new Report(StronglyTypedId.New<ReportId>(), Guard.Utc(at), reporterUserId)
        {
            ReporterUserId = Guard.NotEmpty(reporterUserId),
            TargetType = targetType,
            TargetId = Guard.NotEmpty(targetId),
            RefType = string.IsNullOrWhiteSpace(refType) ? null : refType.Trim(),
            RefId = refId,
            Reason = reason.Trim(),
            Status = ReportStatus.Open,
        };
    }
}
