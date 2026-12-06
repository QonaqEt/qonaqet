using System.Globalization;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Common.Errors;
using Qonaqet.Application.Features.Businesses.Common;
using Qonaqet.Application.Features.Corporate.Queries.CorporateReports;
using Qonaqet.Domain.Businesses;
using Qonaqet.Domain.Files;
using Qonaqet.Domain.Gifts;
using Qonaqet.Domain.Ledger;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Businesses.Queries.GetBusinessReport;

/// <summary>
/// <c>GET business/{businessId}/report?from=&amp;to=</c> (E17-T05): Bakı tarixləri ilə <c>[from, to]</c> (ən çox 92 gün) üçün satılan hədiyyələr,
/// mənbəyə görə təhvillər, komissiya (ledger-dən), balans və günlük sıra. Yalnız sahib (maliyyə məlumatı). Şəxsi məlumat yoxdur.
/// </summary>
public sealed record GetBusinessReportQuery(BusinessId BusinessId, DateOnly From, DateOnly To) : IQuery<BusinessReportDto>;

/// <summary><c>GET business/{businessId}/export.csv?from=&amp;to=</c>: eyni hesabat günlük sətirlərlə CSV kimi.</summary>
public sealed record ExportBusinessReportCsvQuery(BusinessId BusinessId, DateOnly From, DateOnly To) : IQuery<ReportFileDto>;

/// <param name="CommissionQepik">Platforma komissiyası (müsbət ədəd; ledger-də mənfi yazılır).</param>
/// <param name="CreditedQepik">Ledger-də təhvillərə görə yazılan məbləğ (onlayn ödənilmiş mənbələr).</param>
/// <param name="Truncated">Aralıqda <see cref="BusinessReportBuilder.MaxRows"/>-dan çox yazı var; cəmlər natamamdır.</param>
public sealed record BusinessReportDto(
    DateOnly From,
    DateOnly To,
    int GiftsSoldCount,
    long GiftsSoldQepik,
    int RedemptionCount,
    long RedeemedQepik,
    IReadOnlyList<RedemptionSourceTotalDto> BySource,
    long CreditedQepik,
    long CommissionQepik,
    long BalanceQepik,
    IReadOnlyList<BusinessReportDayDto> Days,
    bool Truncated);

/// <param name="BySource">Bu gün mənbəyə görə təhvil sayı.</param>
public sealed record BusinessReportDayDto(
    DateOnly Date, int GiftsSoldCount, long GiftsSoldQepik, int RedemptionCount, long RedeemedQepik, long CommissionQepik,
    IReadOnlyList<RedemptionSourceTotalDto> BySource);

public sealed class BusinessReportBuilder(
    BusinessAccess access, IGiftRepository gifts, IGiftRedemptionRepository giftRedemptions, IClaimRepository claims, ILedgerRepository ledger)
{
    /// <summary>Hesabat aralığının ən böyük uzunluğu (gün).</summary>
    public const int MaxDays = 92;

    /// <summary>Hər mənbədən ən çox bu qədər yazı oxunur.</summary>
    public const int MaxRows = 50_000;

    private static readonly LedgerEntryType[] LedgerTypes = [LedgerEntryType.RedemptionCredit, LedgerEntryType.Commission];

    public async Task<Result<BusinessReportDto>> BuildAsync(BusinessId businessId, DateOnly from, DateOnly to, CancellationToken cancellationToken)
    {
        if (to < from || to.DayNumber - from.DayNumber + 1 > MaxDays)
        {
            return IntegrationErrors.RangeInvalid;
        }

        var grant = await access.RequireAsync(businessId, BusinessPermission.Manage, cancellationToken).ConfigureAwait(false);
        if (grant.IsFailure)
        {
            return grant.Error;
        }

        var start = BakuTime.StartOfDayUtc(from);
        var end = BakuTime.EndOfDayUtc(to);
        var last = end.AddTicks(-1);

        var sales = await gifts.ListSalesAtBusinessAsync(businessId, start, last, MaxRows, cancellationToken).ConfigureAwait(false);
        var giftValues = await giftRedemptions.ListValuesAtBusinessAsync(businessId, start, last, MaxRows, cancellationToken).ConfigureAwait(false);
        var scopes = await gifts.ScopesAsync([.. giftValues.Select(v => v.GiftId).Distinct()], cancellationToken).ConfigureAwait(false);
        var (claimItems, claimTotal) = await claims.ListRedeemedAtBusinessAsync(businessId, start, last, MaxRows, cancellationToken).ConfigureAwait(false);
        var amounts = await ledger.ListAmountsAsync(LedgerAccount.Business(businessId.Value), start, end, LedgerTypes, MaxRows * 2, cancellationToken)
            .ConfigureAwait(false);
        var balance = await ledger.BalanceAsync(LedgerAccount.Business(businessId.Value), cancellationToken).ConfigureAwait(false);

        var redemptions = giftValues
            .Select(v => new Fact(BakuTime.ToBakuDate(v.At), RedemptionSources.Of(scopes.TryGetValue(v.GiftId, out var scope) ? scope : null),
                v.IsReversal ? -1 : 1, v.ValueQepik))
            .Concat(claimItems.Select(c => new Fact(BakuTime.ToBakuDate(c.RedeemedAt!.Value), RedemptionSources.Of(c), 1, c.AmountQepik ?? 0)))
            .ToList();
        var salesByDay = sales.ToLookup(s => BakuTime.ToBakuDate(s.At));
        var commissionByDay = amounts.Where(a => a.Type == LedgerEntryType.Commission).ToLookup(a => BakuTime.ToBakuDate(a.At));
        var redemptionsByDay = redemptions.ToLookup(r => r.Day);

        var days = new List<BusinessReportDayDto>();
        for (var day = from; day <= to; day = day.AddDays(1))
        {
            var dayFacts = redemptionsByDay[day].ToList();
            days.Add(new BusinessReportDayDto(
                day,
                salesByDay[day].Count(),
                salesByDay[day].Sum(s => s.AmountQepik),
                dayFacts.Sum(f => f.Count),
                dayFacts.Sum(f => f.ValueQepik),
                -commissionByDay[day].Sum(a => a.Amount),
                Totals(dayFacts)));
        }

        var truncated = sales.Count >= MaxRows || giftValues.Count >= MaxRows || claimTotal > MaxRows || amounts.Count >= MaxRows * 2;
        return new BusinessReportDto(
            from,
            to,
            sales.Count,
            sales.Sum(s => s.AmountQepik),
            redemptions.Sum(f => f.Count),
            redemptions.Sum(f => f.ValueQepik),
            Totals(redemptions),
            amounts.Where(a => a.Type == LedgerEntryType.RedemptionCredit).Sum(a => a.Amount),
            -amounts.Where(a => a.Type == LedgerEntryType.Commission).Sum(a => a.Amount),
            balance,
            days,
            truncated);
    }

    /// <summary>Günlük sətirlər: tarix, satış, təhvillər (cəmi və mənbəyə görə), komissiya; məbləğlər AZN (<c>12.50</c>).</summary>
    public static (IReadOnlyList<string> Header, IReadOnlyList<IReadOnlyList<string>> Rows) Table(BusinessReportDto report)
    {
        ArgumentNullException.ThrowIfNull(report);
        var sources = Enum.GetValues<RedemptionSource>();
        IReadOnlyList<string> header =
        [
            "Tarix", "Satılan hədiyyə (say)", "Satılan hədiyyə (AZN)", "Təhvil (say)", "Təhvil (AZN)",
            .. sources.Select(s => $"{SourceName(s)} (say)"), "Komissiya (AZN)",
        ];
        var rows = report.Days
            .Select(d => (IReadOnlyList<string>)
            [
                d.Date.ToString("dd.MM.yyyy", CultureInfo.InvariantCulture),
                Count(d.GiftsSoldCount), Azn(d.GiftsSoldQepik), Count(d.RedemptionCount), Azn(d.RedeemedQepik),
                .. sources.Select(s => Count(d.BySource.FirstOrDefault(t => t.Source == s)?.Count ?? 0)),
                Azn(d.CommissionQepik),
            ])
            .Append(
            [
                "Cəmi", Count(report.GiftsSoldCount), Azn(report.GiftsSoldQepik), Count(report.RedemptionCount), Azn(report.RedeemedQepik),
                .. sources.Select(s => Count(report.BySource.FirstOrDefault(t => t.Source == s)?.Count ?? 0)),
                Azn(report.CommissionQepik),
            ])
            .ToList();
        return (header, rows);
    }

    private static string SourceName(RedemptionSource source) => source switch
    {
        RedemptionSource.Gift => "Hədiyyə",
        RedemptionSource.NetworkVoucher => "Şəbəkə vauçeri",
        RedemptionSource.Pool => "Hovuz",
        RedemptionSource.Remote => "Uzaqdan ısmarlama",
        RedemptionSource.BusinessDaily => "Günlük təklif",
        RedemptionSource.Suspended => "Askıda",
        _ => source.ToString(),
    };

    private static string Count(int value) => value.ToString(CultureInfo.InvariantCulture);

    private static string Azn(long qepik) => Money.FromQepik(qepik).ToDecimalString();

    private static List<RedemptionSourceTotalDto> Totals(IEnumerable<Fact> facts) =>
    [
        .. facts.GroupBy(f => f.Source).OrderBy(g => g.Key)
            .Select(g => new RedemptionSourceTotalDto(g.Key, g.Sum(f => f.Count), g.Sum(f => f.ValueQepik))),
    ];

    private sealed record Fact(DateOnly Day, RedemptionSource Source, int Count, long ValueQepik);
}

public sealed class GetBusinessReportHandler(BusinessReportBuilder builder) : IQueryHandler<GetBusinessReportQuery, BusinessReportDto>
{
    public Task<Result<BusinessReportDto>> Handle(GetBusinessReportQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        return builder.BuildAsync(request.BusinessId, request.From, request.To, cancellationToken);
    }
}

public sealed class ExportBusinessReportCsvHandler(BusinessReportBuilder builder, ICsvService csv) : IQueryHandler<ExportBusinessReportCsvQuery, ReportFileDto>
{
    public async Task<Result<ReportFileDto>> Handle(ExportBusinessReportCsvQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var report = await builder.BuildAsync(request.BusinessId, request.From, request.To, cancellationToken).ConfigureAwait(false);
        if (report.IsFailure)
        {
            return report.Error;
        }

        var (header, rows) = BusinessReportBuilder.Table(report.Value);
        using var stream = new MemoryStream();
        await csv.WriteAsync(stream, header, rows, cancellationToken).ConfigureAwait(false);
        var name = string.Create(CultureInfo.InvariantCulture, $"qonaqet-hesabat-{request.From:yyyy-MM-dd}-{request.To:yyyy-MM-dd}.csv");
        return new ReportFileDto(stream.ToArray(), FilePolicy.Csv, name);
    }
}
