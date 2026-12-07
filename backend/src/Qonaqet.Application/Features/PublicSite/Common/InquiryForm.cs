using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Domain.PublicSite;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Validation;

namespace Qonaqet.Application.Features.PublicSite.Common;

/// <summary>Formanın cavabı: yalnız qəbul olunduğu (heç bir ID və ya məlumat qaytarılmır).</summary>
public sealed record InquiryReceivedDto(bool Received);

/// <summary>Landing formalarının ortaq sahələri. <see cref="Website"/> botlar üçün gizli tələdir (honeypot): insan onu boş saxlayır.</summary>
public interface IInquiryForm
{
    string ContactName { get; }

    string Organization { get; }

    string Email { get; }

    string? Phone { get; }

    string? Topic { get; }

    string? Message { get; }

    string? Website { get; }
}

public static class InquiryForm
{
    /// <summary>Eyni email-dən gündə ən çox bu qədər müraciət saxlanılır; artığı səssizcə qəbul edilir, amma yazılmır.</summary>
    public const int DailyPerEmail = 3;

    private static readonly System.Text.RegularExpressions.Regex Phone = new(@"^\+?[0-9 ()-]{7,30}$", System.Text.RegularExpressions.RegexOptions.CultureInvariant);

    public static void AddRules<T>(Validator<T> validator, Action<string, Func<T, bool>, string, string> rule)
        where T : IInquiryForm
    {
        ArgumentNullException.ThrowIfNull(validator);
        ArgumentNullException.ThrowIfNull(rule);
        rule("contactName", x => Length(x.ContactName, 2, Inquiry.NameMaxLength), "name_invalid", "Adınızı yazın (2–100 simvol).");
        rule("organization", x => Length(x.Organization, 2, Inquiry.OrganizationMaxLength), "organization_invalid", "Təşkilatın adını yazın (2–150 simvol).");
        rule("email", x => x.Email is { Length: <= Inquiry.EmailMaxLength } e && IsEmail(e.Trim()), "email_invalid", "Düzgün email yazın.");
        rule("phone", x => string.IsNullOrWhiteSpace(x.Phone) || Phone.IsMatch(x.Phone.Trim()), "phone_invalid", "Telefon nömrəsi düzgün deyil.");
        rule("topic", x => x.Topic is null || x.Topic.Trim().Length <= Inquiry.TopicMaxLength, "topic_invalid", "Mövzu çox uzundur.");
        rule("message", x => x.Message is null || x.Message.Trim().Length <= Inquiry.MessageMaxLength, "message_invalid", "Mesaj 1000 simvoldan uzun ola bilməz.");
    }

    /// <summary>
    /// Spam qoruması: honeypot doludursa və ya eyni email-dən gündəlik limit keçilibsə, cavab eynidir (bot fərqi görməsin), amma heç nə yazılmır.
    /// IP üzrə limit HTTP səviyyəsindədir (<c>public-form</c> rate limit).
    /// </summary>
    public static async Task<Result<InquiryReceivedDto>> SubmitAsync(
        IInquiryRepository inquiries, IClock clock, InquiryKind kind, IInquiryForm form, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(inquiries);
        ArgumentNullException.ThrowIfNull(clock);
        ArgumentNullException.ThrowIfNull(form);
        if (!string.IsNullOrWhiteSpace(form.Website))
        {
            return new InquiryReceivedDto(true);
        }

        var now = clock.UtcNow;
        var email = form.Email.Trim().ToLowerInvariant();
        if (await inquiries.CountByEmailSinceAsync(email, now.AddDays(-1), cancellationToken).ConfigureAwait(false) >= DailyPerEmail)
        {
            return new InquiryReceivedDto(true);
        }

        var inquiry = Inquiry.Submit(kind, form.ContactName, form.Organization, email, form.Phone, form.Topic, form.Message, now);
        await inquiries.AddAsync(inquiry, cancellationToken).ConfigureAwait(false);
        return new InquiryReceivedDto(true);
    }

    private static bool Length(string? value, int min, int max) => value?.Trim().Length is { } n && n >= min && n <= max;

    private static bool IsEmail(string value)
    {
        var at = value.IndexOf('@', StringComparison.Ordinal);
        return at > 0 && at == value.LastIndexOf('@') && value.IndexOf('.', at) > at + 1 && !value.EndsWith('.') && !value.Any(char.IsWhiteSpace);
    }
}
