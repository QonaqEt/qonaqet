using Qonaqet.SharedKernel;

namespace Qonaqet.Application.Common.Errors;

public static class ModerationErrors
{
    public static readonly Error TargetNotFound = Error.NotFound("report_target_not_found", "Şikayət etdiyiniz biznes və ya istifadəçi tapılmadı.");

    public static readonly Error SelfReport = Error.Validation("report_self", "Özünüzdən şikayət edə bilməzsiniz.");

    public static readonly Error NotFound = Error.NotFound("report_not_found", "Şikayət tapılmadı.");

    public static readonly Error AlreadyReviewed = Error.Conflict("report_already_reviewed", "Bu şikayətə artıq baxılıb.");

    public static readonly Error DailyLimit = Error.TooManyRequests("limit_reached", "Bu gün çox sayda şikayət göndərmisiniz. Sabah yenidən cəhd edin.");
}
