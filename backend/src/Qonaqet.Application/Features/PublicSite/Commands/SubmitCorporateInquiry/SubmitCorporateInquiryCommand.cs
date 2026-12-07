using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Features.PublicSite.Common;
using Qonaqet.Domain.PublicSite;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;
using Qonaqet.SharedKernel.Validation;

namespace Qonaqet.Application.Features.PublicSite.Commands.SubmitCorporateInquiry;

/// <summary><c>POST public/corporate-inquiries</c> (anonim, landing "Əlaqə"): şirkət korporativ hədiyyə və ya CSR ilə maraqlanır.</summary>
[PublicRequest]
public sealed record SubmitCorporateInquiryCommand(
    string ContactName, string Organization, string Email, string? Phone, string? Topic, string? Message, string? Website)
    : ICommand<InquiryReceivedDto>, IInquiryForm;

public sealed class SubmitCorporateInquiryValidator : Validator<SubmitCorporateInquiryCommand>
{
    public SubmitCorporateInquiryValidator() => InquiryForm.AddRules(this, Rule);
}

public sealed class SubmitCorporateInquiryHandler(IInquiryRepository inquiries, IClock clock)
    : ICommandHandler<SubmitCorporateInquiryCommand, InquiryReceivedDto>
{
    public Task<Result<InquiryReceivedDto>> Handle(SubmitCorporateInquiryCommand request, CancellationToken cancellationToken) =>
        InquiryForm.SubmitAsync(inquiries, clock, InquiryKind.CorporateInquiry, request, cancellationToken);
}
