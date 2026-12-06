using Qonaqet.Domain.Moderation;

namespace Qonaqet.Domain.Tests.Moderation;

public sealed class ReportTests
{
    private static readonly DateTimeOffset At = new(2026, 12, 6, 10, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Review_decides_an_open_report_once()
    {
        var report = Report.Submit(Guid.NewGuid(), ReportTargetType.User, Guid.NewGuid(), null, null, "Saxta hesabdır.", At);
        var admin = Guid.NewGuid();

        Assert.True(report.Review(ReportStatus.Dismissed, "  Sübut yoxdur. ", admin, At.AddHours(1)));
        Assert.Equal((ReportStatus.Dismissed, "Sübut yoxdur.", admin), (report.Status, report.ReviewNote, report.ReviewedBy));
        Assert.False(report.Review(ReportStatus.Resolved, null, admin, At.AddHours(2)));
        Assert.Equal(ReportStatus.Dismissed, report.Status);
    }

    [Fact]
    public void Review_rejects_open_as_a_decision_and_overlong_notes()
    {
        var report = Report.Submit(Guid.NewGuid(), ReportTargetType.User, Guid.NewGuid(), null, null, "Saxta hesabdır.", At);
        Assert.Throws<ArgumentOutOfRangeException>(() => report.Review(ReportStatus.Open, null, Guid.NewGuid(), At));
        Assert.Throws<ArgumentException>(() => report.Review(ReportStatus.Resolved, new string('x', Report.ReviewNoteMaxLength + 1), Guid.NewGuid(), At));
        Assert.Equal(ReportStatus.Open, report.Status);
    }
}
