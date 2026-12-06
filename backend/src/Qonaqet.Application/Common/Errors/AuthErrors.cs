using Qonaqet.SharedKernel;

namespace Qonaqet.Application.Common.Errors;

/// <summary>Auth və hesab xəta kodları (sabit API müqaviləsi).</summary>
public static class AuthErrors
{
    public static readonly Error OtpSendLimit =
        Error.TooManyRequests("otp_send_limit", "Çox sayda kod istənilib. Bir az sonra yenidən cəhd edin.");

    public static readonly Error OtpInvalid =
        Error.Validation("otp_invalid", "Kod yanlışdır və ya vaxtı bitib.");

    public static readonly Error UserNotFound =
        Error.NotFound("user_not_found", "İstifadəçi tapılmadı.");

    public static readonly Error UserBlocked =
        Error.Forbidden("user_blocked", "Hesabınız bloklanıb.");

    public static readonly Error CannotBlockSelf =
        Error.Conflict("cannot_block_self", "Özünüzü bloklaya bilməzsiniz.");

    public static readonly Error FirstNameRequired =
        Error.Validation("first_name_required", "Ad boş ola bilməz.");

    public static readonly Error CannotRemoveOwnAdmin =
        Error.Conflict("cannot_remove_own_admin", "Öz admin rolunuzu silə bilməzsiniz.");

    public static readonly Error RefreshTokenInvalid =
        Error.Unauthorized("refresh_token_invalid", "Sessiya etibarsızdır. Yenidən daxil olun.");

    public static readonly Error RefreshTokenReused =
        Error.Unauthorized("refresh_token_reused", "Sessiya təhlükəsizlik səbəbilə bağlandı. Yenidən daxil olun.");

    public static readonly Error UserNotDeleted = Error.Conflict("user_not_deleted", "Hesab silinməyib: bərpa lazım deyil.");

    public static readonly Error EmailTaken = Error.Conflict("email_taken", "Bu email ilə artıq başqa aktiv hesab var: köhnə hesab bərpa oluna bilməz.");
}
