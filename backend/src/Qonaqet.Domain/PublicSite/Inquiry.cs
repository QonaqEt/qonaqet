using Qonaqet.SharedKernel;

namespace Qonaqet.Domain.PublicSite;

public readonly record struct InquiryId(Guid Value) : IStronglyTypedId<InquiryId>
{
    public static InquiryId From(Guid value) => new(value);
}

public enum InquiryKind
{
    /// <summary>"Partnyor ol": biznes platformaya qoşulmaq istəyir.</summary>
    PartnerApplication,

    /// <summary>"Əlaqə": şirkət korporativ hədiyyə və ya CSR ilə maraqlanır.</summary>
    CorporateInquiry,
}

public enum InquiryStatus
{
    New,
    Handled,
}

/// <summary>
/// Landing formalarından gələn müraciət (<c>inquiries</c>): anonimdir, yalnız əlaqə üçün lazım olan məlumat saxlanılır.
/// Admin baxışı ayrıca task-dır (E18-T07).
/// </summary>
public sealed class Inquiry : AggregateRoot<InquiryId>
{
    public const int NameMaxLength = 100;
    public const int OrganizationMaxLength = 150;
    public const int EmailMaxLength = 254;
    public const int PhoneMaxLength = 30;
    public const int TopicMaxLength = 60;
    public const int MessageMaxLength = 1000;

    private Inquiry(InquiryId id, DateTimeOffset createdAt)
        : base(id, createdAt, null)
    {
    }

    private Inquiry()
    {
    }

    public InquiryKind Kind { get; private set; }

    public string ContactName { get; private set; } = string.Empty;

    public string Organization { get; private set; } = string.Empty;

    public string Email { get; private set; } = string.Empty;

    public string? Phone { get; private set; }

    /// <summary>Partnyor üçün biznes növü, şirkət üçün maraq (hədiyyə, CSR...): sərbəst qısa mətn.</summary>
    public string? Topic { get; private set; }

    public string? Message { get; private set; }

    public InquiryStatus Status { get; private set; }

    public static Inquiry Submit(
        InquiryKind kind, string contactName, string organization, string email, string? phone, string? topic, string? message, DateTimeOffset at)
    {
        if (!Enum.IsDefined(kind))
        {
            throw new ArgumentOutOfRangeException(nameof(kind));
        }

        return new Inquiry(StronglyTypedId.New<InquiryId>(), Guard.Utc(at))
        {
            Kind = kind,
            ContactName = Required(contactName, NameMaxLength, nameof(contactName)),
            Organization = Required(organization, OrganizationMaxLength, nameof(organization)),
            Email = Required(email, EmailMaxLength, nameof(email)).ToLowerInvariant(),
            Phone = Optional(phone, PhoneMaxLength, nameof(phone)),
            Topic = Optional(topic, TopicMaxLength, nameof(topic)),
            Message = Optional(message, MessageMaxLength, nameof(message)),
            Status = InquiryStatus.New,
        };
    }

    private static string Required(string value, int max, string name) =>
        Optional(value, max, name) ?? throw new ArgumentException("Boş ola bilməz.", name);

    private static string? Optional(string? value, int max, string name)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        var trimmed = value.Trim();
        return trimmed.Length <= max ? trimmed : throw new ArgumentException("Çox uzundur.", name);
    }
}
