using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Features.PublicSite.Common;
using Qonaqet.Domain.PublicSite;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;
using Qonaqet.SharedKernel.Validation;

namespace Qonaqet.Application.Features.PublicSite.Commands.SubmitPartnerApplication;

/// <summary><c>POST public/partner-applications</c> (anonim, landing "Partnyor ol"): biznes əlaqə məlumatını qoyur, komanda əlaqə saxlayır.</summary>
[PublicRequest]
public sealed record SubmitPartnerApplicationCommand(
    string ContactName, string Organization, string Email, string? Phone, string? Topic, string? Message, string? Website)
    : ICommand<InquiryReceivedDto>, IInquiryForm;

public sealed class SubmitPartnerApplicationValidator : Validator<SubmitPartnerApplicationCommand>
{
    public SubmitPartnerApplicationValidator() => InquiryForm.AddRules(this, Rule);
}

public sealed class SubmitPartnerApplicationHandler(IInquiryRepository inquiries, IClock clock)
    : ICommandHandler<SubmitPartnerApplicationCommand, InquiryReceivedDto>
{
    public Task<Result<InquiryReceivedDto>> Handle(SubmitPartnerApplicationCommand request, CancellationToken cancellationToken) =>
        InquiryForm.SubmitAsync(inquiries, clock, InquiryKind.PartnerApplication, request, cancellationToken);
}
