using Qonaqet.SharedKernel;

namespace Qonaqet.Domain.Leaderboard;

public readonly record struct BusinessCertificateId(Guid Value) : IStronglyTypedId<BusinessCertificateId>
{
    public static BusinessCertificateId From(Guid value) => new(value);
}

public enum BusinessCertificateStatus
{
    Pending,
    Ready,
    Failed,
}

/// <summary>
/// "Ayın ən qonaqpərvər biznesi" sertifikatı (<c>businessCertificates</c>, E17-T09): aylıq biznes lövhəsində #1 olan biznes üçün PDF.
/// PDF Worker-də (headless Chromium) yaradılır, ona görə sorğu asinxrondur — Api qeydi yaradır (sorğu anındakı yer və xal snapshot-u ilə),
/// Worker <see cref="BusinessCertificateRequested"/>-i emal edib faylı saxlayır və qeydi <c>Ready</c> edir.
/// </summary>
public sealed class BusinessCertificate : AggregateRoot<BusinessCertificateId>
{
    private BusinessCertificate(BusinessCertificateId id, DateTimeOffset createdAt, Guid? createdBy)
        : base(id, createdAt, createdBy)
    {
    }

    private BusinessCertificate()
    {
    }

    public Guid BusinessId { get; private set; }

    /// <summary>Aylıq dövr açarı (<c>yyyy-MM</c>, Bakı vaxtı).</summary>
    public string PeriodKey { get; private set; } = string.Empty;

    /// <summary>Sorğu anındakı biznes adı (sertifikatda yazılan).</summary>
    public string BusinessName { get; private set; } = string.Empty;

    public int Points { get; private set; }

    /// <summary>Dövr sorğu anında bitmişdisə <c>true</c>; cari ay üçün sertifikat "bu günə qədər" kimi yazılır.</summary>
    public bool IsFinal { get; private set; }

    public BusinessCertificateStatus Status { get; private set; }

    public Guid? FileId { get; private set; }

    public DateTimeOffset? CompletedAt { get; private set; }

    public static BusinessCertificate Request(
        Guid businessId, string periodKey, string businessName, int points, bool isFinal, Guid requestedBy, DateTimeOffset at)
    {
        if (!LeaderboardPeriod.IsValidKey(LeaderboardPeriodType.Month, periodKey))
        {
            throw new ArgumentException("Aylıq dövr açarı gözlənilirdi.", nameof(periodKey));
        }

        var certificate = new BusinessCertificate(StronglyTypedId.New<BusinessCertificateId>(), Guard.Utc(at), requestedBy)
        {
            BusinessId = Guard.NotEmpty(businessId),
            PeriodKey = periodKey,
            BusinessName = Guard.NotNullOrWhiteSpace(businessName),
            Points = points,
            IsFinal = isFinal,
            Status = BusinessCertificateStatus.Pending,
        };
        certificate.Raise(new BusinessCertificateRequested(certificate.Id, at));
        return certificate;
    }

    public bool Complete(Guid fileId, DateTimeOffset at)
    {
        if (Status != BusinessCertificateStatus.Pending)
        {
            return false;
        }

        Status = BusinessCertificateStatus.Ready;
        FileId = Guard.NotEmpty(fileId);
        CompletedAt = Guard.Utc(at);
        MarkUpdated(at, null);
        return true;
    }

    public bool Fail(DateTimeOffset at)
    {
        if (Status != BusinessCertificateStatus.Pending)
        {
            return false;
        }

        Status = BusinessCertificateStatus.Failed;
        CompletedAt = Guard.Utc(at);
        MarkUpdated(at, null);
        return true;
    }
}

public sealed record BusinessCertificateRequested(BusinessCertificateId CertificateId, DateTimeOffset At) : DomainEvent(At);
