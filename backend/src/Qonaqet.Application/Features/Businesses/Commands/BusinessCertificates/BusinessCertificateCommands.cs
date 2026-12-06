using System.Globalization;
using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Common.Errors;
using Qonaqet.Application.Features.Businesses.Common;
using Qonaqet.Application.Features.Corporate.Queries.CorporateReports;
using Qonaqet.Application.Features.Files.Common;
using Qonaqet.Application.Features.Leaderboard.Common;
using Qonaqet.Domain.Businesses;
using Qonaqet.Domain.Files;
using Qonaqet.Domain.Leaderboard;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Businesses.Commands.BusinessCertificates;

public sealed record BusinessCertificateDto(
    Guid Id, string PeriodKey, int Points, bool IsFinal, BusinessCertificateStatus Status, DateTimeOffset CreatedAt, DateTimeOffset? CompletedAt);

/// <param name="Rank">Görünən yer; lövhədə xalı yoxdursa <c>null</c>.</param>
public sealed record BusinessPlaceDto(LeaderboardPeriodType PeriodType, string PeriodKey, int? Rank, int? Points);

/// <param name="CertificatePeriods">Sertifikat istənə bilən aylar: cari və ya keçən ayda #1.</param>
public sealed record BusinessStandingDto(
    IReadOnlyList<BusinessPlaceDto> Places, IReadOnlyList<string> CertificatePeriods, IReadOnlyList<BusinessCertificateDto> Certificates);

/// <summary>
/// <c>GET business/{businessId}/leaderboard</c> (E17-T09): biznesin həftəlik, aylıq, keçən ay və bütün zamanlar üzrə yeri, sertifikat istənə
/// bilən aylar və son sertifikat sorğuları. Yalnız sahib.
/// </summary>
[RequiresActiveAccount]
public sealed record GetBusinessStandingQuery(BusinessId BusinessId) : IQuery<BusinessStandingDto>;

/// <summary>
/// <c>POST business/{businessId}/certificates</c>: "Ayın ən qonaqpərvər biznesi" sertifikatı (cari və ya keçən ay, yalnız #1). PDF Worker-də
/// yaradılır; cavab sorğudur, klient <c>GET …/certificates/{id}</c> ilə hazır olmasını gözləyib faylı endirir.
/// </summary>
[RequiresActiveAccount]
public sealed record RequestBusinessCertificateCommand(BusinessId BusinessId, string PeriodKey) : ICommand<BusinessCertificateDto>;

[RequiresActiveAccount]
public sealed record GetBusinessCertificateQuery(BusinessId BusinessId, BusinessCertificateId CertificateId) : IQuery<BusinessCertificateDto>;

[RequiresActiveAccount]
public sealed record DownloadBusinessCertificateQuery(BusinessId BusinessId, BusinessCertificateId CertificateId) : IQuery<ReportFileDto>;

public static class BusinessCertificates
{
    public const int Recent = 10;

    public static BusinessCertificateDto ToDto(this BusinessCertificate c)
    {
        ArgumentNullException.ThrowIfNull(c);
        return new BusinessCertificateDto(c.Id.Value, c.PeriodKey, c.Points, c.IsFinal, c.Status, c.CreatedAt, c.CompletedAt);
    }

    /// <summary>Sertifikat üçün yoxlanılan aylar: cari (hələ bitməyib) və keçən (bitib).</summary>
    public static IReadOnlyList<(LeaderboardPeriod Period, bool IsFinal)> Months(DateTimeOffset now) =>
        [(LeaderboardPeriod.Current(LeaderboardPeriodType.Month, now), false), (LeaderboardPeriod.Previous(LeaderboardPeriodType.Month, now), true)];

    public static async Task<Result<BusinessCertificate>> RequireAsync(
        BusinessAccess access, IBusinessCertificateRepository certificates, BusinessId businessId, BusinessCertificateId id, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(access);
        ArgumentNullException.ThrowIfNull(certificates);
        var grant = await access.RequireAsync(businessId, BusinessPermission.Manage, cancellationToken).ConfigureAwait(false);
        if (grant.IsFailure)
        {
            return grant.Error;
        }

        var certificate = await certificates.GetAsync(id, cancellationToken).ConfigureAwait(false);
        return certificate is null || certificate.BusinessId != businessId.Value ? BusinessErrors.CertificateNotFound : certificate;
    }
}

public sealed class GetBusinessStandingHandler(BusinessAccess access, LeaderboardPosition position, IBusinessCertificateRepository certificates, IClock clock)
    : IQueryHandler<GetBusinessStandingQuery, BusinessStandingDto>
{
    public async Task<Result<BusinessStandingDto>> Handle(GetBusinessStandingQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var grant = await access.RequireAsync(request.BusinessId, BusinessPermission.Manage, cancellationToken).ConfigureAwait(false);
        if (grant.IsFailure)
        {
            return grant.Error;
        }

        var now = clock.UtcNow;
        var id = request.BusinessId.Value;
        LeaderboardPeriod[] periods =
        [
            LeaderboardPeriod.Current(LeaderboardPeriodType.Week, now),
            LeaderboardPeriod.Current(LeaderboardPeriodType.Month, now),
            LeaderboardPeriod.Previous(LeaderboardPeriodType.Month, now),
            LeaderboardPeriod.AllTime,
        ];

        var places = new List<BusinessPlaceDto>();
        foreach (var period in periods)
        {
            var place = await position.OfAsync(new LeaderboardBoard(ScoreSubjectType.Business, period.Type, period.Key), id, cancellationToken)
                .ConfigureAwait(false);
            places.Add(new BusinessPlaceDto(period.Type, period.Key, place?.Rank, place?.Points));
        }

        var eligible = places.Where(p => p is { PeriodType: LeaderboardPeriodType.Month, Rank: 1 }).Select(p => p.PeriodKey).ToList();
        var recent = await certificates.ListForBusinessAsync(id, BusinessCertificates.Recent, cancellationToken).ConfigureAwait(false);
        return new BusinessStandingDto(places, eligible, [.. recent.Select(c => c.ToDto())]);
    }
}

public sealed class RequestBusinessCertificateHandler(
    BusinessAccess access, LeaderboardPosition position, IBusinessCertificateRepository certificates, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<RequestBusinessCertificateCommand, BusinessCertificateDto>
{
    public async Task<Result<BusinessCertificateDto>> Handle(RequestBusinessCertificateCommand request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var grant = await access.RequireAsync(request.BusinessId, BusinessPermission.Manage, cancellationToken).ConfigureAwait(false);
        if (grant.IsFailure)
        {
            return grant.Error;
        }

        var now = clock.UtcNow;
        var months = BusinessCertificates.Months(now).Where(m => m.Period.Key == request.PeriodKey).ToList();
        if (months.Count == 0)
        {
            return BusinessErrors.CertificatePeriodInvalid;
        }

        var (period, isFinal) = months[0];

        var place = await position.OfAsync(new LeaderboardBoard(ScoreSubjectType.Business, period.Type, period.Key), request.BusinessId.Value, cancellationToken)
            .ConfigureAwait(false);
        if (place is not { Rank: 1 })
        {
            return BusinessErrors.CertificateNotEligible;
        }

        var actor = currentUser.ActorId ?? throw new InvalidOperationException("Autentifikasiya olunmuş aktor gözlənilirdi.");
        var certificate = BusinessCertificate.Request(request.BusinessId.Value, period.Key, grant.Value.Business.Name, place.Points, isFinal, actor, now);
        await certificates.AddAsync(certificate, cancellationToken).ConfigureAwait(false);
        return certificate.ToDto();
    }
}

public sealed class GetBusinessCertificateHandler(BusinessAccess access, IBusinessCertificateRepository certificates)
    : IQueryHandler<GetBusinessCertificateQuery, BusinessCertificateDto>
{
    public async Task<Result<BusinessCertificateDto>> Handle(GetBusinessCertificateQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var certificate = await BusinessCertificates.RequireAsync(access, certificates, request.BusinessId, request.CertificateId, cancellationToken)
            .ConfigureAwait(false);
        return certificate.IsFailure ? certificate.Error : certificate.Value.ToDto();
    }
}

public sealed class DownloadBusinessCertificateHandler(
    BusinessAccess access, IBusinessCertificateRepository certificates, IStoredFileRepository files, IFileStorage storage)
    : IQueryHandler<DownloadBusinessCertificateQuery, ReportFileDto>
{
    public async Task<Result<ReportFileDto>> Handle(DownloadBusinessCertificateQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var certificate = await BusinessCertificates.RequireAsync(access, certificates, request.BusinessId, request.CertificateId, cancellationToken)
            .ConfigureAwait(false);
        if (certificate.IsFailure)
        {
            return certificate.Error;
        }

        if (certificate.Value is not { Status: BusinessCertificateStatus.Ready, FileId: { } fileId })
        {
            return BusinessErrors.CertificateNotReady;
        }

        var file = await files.GetAsync(FileId.From(fileId), cancellationToken).ConfigureAwait(false);
        var content = file is null ? null : await storage.OpenReadAsync(file.ObjectKey, cancellationToken).ConfigureAwait(false);
        if (content is null)
        {
            return BusinessErrors.CertificateNotReady;
        }

        await using var stream = content.Content;
        using var buffer = new MemoryStream();
        await stream.CopyToAsync(buffer, cancellationToken).ConfigureAwait(false);
        return new ReportFileDto(buffer.ToArray(), FilePolicy.Pdf, $"qonaqet-sertifikat-{certificate.Value.PeriodKey}.pdf");
    }
}

/// <summary>
/// Sertifikat PDF-inin yaradılması (Worker consumer-i çağırır): <c>certificate</c> şablonu → PDF → <c>files</c> (<c>Certificate</c>), qeyd
/// <c>Ready</c> olur; xətada <c>Failed</c> (sahib yenisini istəyə bilər). İdempotentdir: yalnız <c>Pending</c> emal olunur.
/// </summary>
public sealed class BusinessCertificateRenderer(IBusinessCertificateRepository certificates, IPdfRenderer pdf, FileUploader uploader, IClock clock)
{
    public const string Template = "certificate";

    private static readonly string[] Months =
        ["Yanvar", "Fevral", "Mart", "Aprel", "May", "İyun", "İyul", "Avqust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"];

    /// <summary><c>2026-11</c> → "Noyabr 2026".</summary>
    public static string MonthName(string periodKey)
    {
        ArgumentNullException.ThrowIfNull(periodKey);
        var year = int.Parse(periodKey.AsSpan(0, 4), CultureInfo.InvariantCulture);
        var month = int.Parse(periodKey.AsSpan(5, 2), CultureInfo.InvariantCulture);
        return string.Create(CultureInfo.InvariantCulture, $"{Months[month - 1]} {year}");
    }

    public async Task<bool> RenderAsync(BusinessCertificateId id, CancellationToken cancellationToken)
    {
        var certificate = await certificates.GetAsync(id, cancellationToken).ConfigureAwait(false);
        if (certificate is not { Status: BusinessCertificateStatus.Pending })
        {
            return false;
        }

        try
        {
            var month = MonthName(certificate.PeriodKey);
            var issued = BakuTime.ToBakuTime(certificate.CreatedAt).ToString("dd.MM.yyyy", CultureInfo.InvariantCulture);
            var model = new Dictionary<string, string?>
            {
                ["title"] = "Ayın ən qonaqpərvər biznesi",
                ["businessName"] = certificate.BusinessName,
                ["lead"] = certificate.IsFinal
                    ? $"{month} ayında QONAQET reytinqində ən çox insanı qonaq edən biznes. Səxavətiniz və qonaqpərvərliyiniz üçün təşəkkür edirik!"
                    : $"{month} ayında ({issued} tarixinə) QONAQET reytinqində ən çox insanı qonaq edən biznes. Səxavətiniz üçün təşəkkür edirik!",
                ["stats"] = string.Create(CultureInfo.InvariantCulture, $"Biznes reytinqi · 1-ci yer · {certificate.Points} xal"),
                ["issuedAt"] = issued,
            };
            var bytes = await pdf.RenderTemplateAsync(Template, model, null, cancellationToken).ConfigureAwait(false);
            var file = await uploader.UploadAsync(
                new FileUpload(FilePurpose.Certificate, FilePolicy.Pdf, bytes), FileOwnerType.Business, certificate.BusinessId, certificate.CreatedBy, cancellationToken)
                .ConfigureAwait(false);
            if (file.IsFailure)
            {
                throw new InvalidOperationException($"Sertifikat faylı saxlanılmadı: {file.Error.Code}");
            }

            certificate.Complete(file.Value.Id.Value, clock.UtcNow);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            certificate.Fail(clock.UtcNow);
        }

        await certificates.UpdateAsync(certificate, cancellationToken).ConfigureAwait(false);
        return certificate.Status == BusinessCertificateStatus.Ready;
    }
}
