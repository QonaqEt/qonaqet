using Qonaqet.SharedKernel;

namespace Qonaqet.Application.Common.Errors;

public static class ModerationErrors
{
    public static readonly Error TargetNotFound = Error.NotFound("report_target_not_found", "Şikayət etdiyiniz biznes və ya istifadəçi tapılmadı.");

    public static readonly Error SelfReport = Error.Validation("report_self", "Özünüzdən şikayət edə bilməzsiniz.");

    public static readonly Error DailyLimit = Error.TooManyRequests("limit_reached", "Bu gün çox sayda şikayət göndərmisiniz. Sabah yenidən cəhd edin.");
}
