using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Qonaqet.Application.Features.Ledger.Common;
using Qonaqet.Application.Features.Businesses.Common;
using Qonaqet.Application.Common;
using Qonaqet.Application.Features.Catalog.Common;
using Qonaqet.Application.Features.Businesses.Commands.AddStaff;
using Qonaqet.Application.Features.Businesses.Commands.ChangeBusinessSettings;
using Qonaqet.Application.Features.Businesses.Commands.RemoveStaff;
using Qonaqet.Application.Features.Businesses.Queries.GetBusinessReport;
using Qonaqet.Application.Features.Businesses.Queries.GetMyBusiness;
using Qonaqet.Application.Features.Businesses.Queries.ListBusinessRedemptions;
using Qonaqet.Application.Features.Businesses.Queries.ListStaff;
using Qonaqet.Application.Features.Catalog.Commands.CreateCatalogItem;
using Qonaqet.Application.Features.Catalog.Commands.DeleteCatalogItem;
using Qonaqet.Application.Features.Catalog.Commands.UpdateCatalogItem;
using Qonaqet.Application.Features.Catalog.Queries.ListCatalogItems;
using Qonaqet.Application.Features.Ledger.Queries.GetBusinessLedger;
using Qonaqet.Application.Features.Ledger.Queries.ListBusinessPayouts;
using Qonaqet.Domain.Catalog;
using Qonaqet.Domain.Businesses;
using Qonaqet.Infrastructure.Web;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Api.Controllers;

/// <summary>
/// Biznes paneli. Biznes həmişə URL-də açıq verilir (<c>/business/{businessId}/…</c>); giriş (sahib/işçi/admin) handler-də
/// üzvlüklə yoxlanılır, başqa biznesə müraciət <c>403</c> alır.
/// </summary>
[ApiController]
[Route("api/v1/business/{businessId:guid}")]
public sealed class BusinessPanelController(ISender sender) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<BusinessDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(Guid businessId, CancellationToken cancellationToken) =>
        (await sender.Send(new GetMyBusinessQuery(BusinessId.From(businessId)), cancellationToken)).ToActionResult();

    [HttpPatch("settings")]
    [ProducesResponseType<BusinessDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ChangeSettings(Guid businessId, SettingsRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        return (await sender.Send(
            new ChangeBusinessSettingsCommand(
                BusinessId.From(businessId), request.AcceptsPool, request.AcceptsNetworkVouchers, request.VoucherMinQepik, request.VoucherMaxQepik),
            cancellationToken)).ToActionResult();
    }

    [HttpGet("staff")]
    [ProducesResponseType<IReadOnlyList<StaffMemberDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ListStaff(Guid businessId, CancellationToken cancellationToken) =>
        (await sender.Send(new ListStaffQuery(BusinessId.From(businessId)), cancellationToken)).ToActionResult();

    [HttpPost("staff")]
    [ProducesResponseType<StaffMemberDto>(StatusCodes.Status201Created)]
    public async Task<IActionResult> AddStaff(Guid businessId, AddStaffRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var result = await sender.Send(new AddStaffCommand(BusinessId.From(businessId), request.Email), cancellationToken);
        return result.IsSuccess ? StatusCode(StatusCodes.Status201Created, result.Value) : result.ToActionResult();
    }

    [HttpDelete("staff/{userId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> RemoveStaff(Guid businessId, Guid userId, [FromQuery] string? reason, CancellationToken cancellationToken) =>
        (await sender.Send(new RemoveStaffCommand(BusinessId.From(businessId), userId, reason), cancellationToken)).ToActionResult();

    /// <summary>Bir Bakı günündəki təhvillər (default bu gün) və mənbəyə görə say/dəyər; sahib və işçi.</summary>
    [HttpGet("redemptions")]
    [ProducesResponseType<BusinessRedemptionsDayDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Redemptions(Guid businessId, [FromQuery] DateOnly? date, CancellationToken cancellationToken) =>
        (await sender.Send(new ListBusinessRedemptionsQuery(BusinessId.From(businessId), date), cancellationToken)).ToActionResult();

    /// <summary>Hesabat: Bakı tarixləri ilə <c>[from, to]</c> (ən çox 92 gün) satışlar, mənbəyə görə təhvillər, komissiya, balans; yalnız sahib.</summary>
    [HttpGet("report")]
    [ProducesResponseType<BusinessReportDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Report(Guid businessId, [FromQuery] DateOnly from, [FromQuery] DateOnly to, CancellationToken cancellationToken) =>
        (await sender.Send(new GetBusinessReportQuery(BusinessId.From(businessId), from, to), cancellationToken)).ToActionResult();

    /// <summary>Eyni hesabat günlük sətirlərlə CSV (UTF-8 BOM); yalnız sahib.</summary>
    [HttpGet("export.csv")]
    [ProducesResponseType<byte[]>(StatusCodes.Status200OK, "text/csv")]
    public async Task<IActionResult> ExportCsv(Guid businessId, [FromQuery] DateOnly from, [FromQuery] DateOnly to, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new ExportBusinessReportCsvQuery(BusinessId.From(businessId), from, to), cancellationToken);
        return result.IsSuccess ? File(result.Value.Content, result.Value.ContentType, result.Value.FileName) : result.ToActionResult();
    }

    /// <summary>Balans (ledger-dən) və yazılar; yalnız sahib.</summary>
    [HttpGet("ledger")]
    [ProducesResponseType<BusinessLedgerDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Ledger(Guid businessId, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken) =>
        (await sender.Send(new GetBusinessLedgerQuery(BusinessId.From(businessId), page, pageSize), cancellationToken)).ToActionResult();

    /// <summary>Biznesə edilmiş bank köçürmələri; yalnız sahib.</summary>
    [HttpGet("payouts")]
    [ProducesResponseType<PagedResult<PayoutDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Payouts(Guid businessId, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken) =>
        (await sender.Send(new ListBusinessPayoutsQuery(BusinessId.From(businessId), page, pageSize), cancellationToken)).ToActionResult();

    [HttpGet("catalog")]
    [ProducesResponseType<IReadOnlyList<CatalogItemDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ListCatalog(Guid businessId, CancellationToken cancellationToken) =>
        (await sender.Send(new ListCatalogItemsQuery(BusinessId.From(businessId)), cancellationToken)).ToActionResult();

    [HttpPost("catalog")]
    [ProducesResponseType<CatalogItemDto>(StatusCodes.Status201Created)]
    public async Task<IActionResult> CreateCatalogItem(Guid businessId, CatalogItemRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var result = await sender.Send(
            new CreateCatalogItemCommand(
                BusinessId.From(businessId), request.Title, request.Description, request.PriceQepik, request.ImageFileId, request.Group, request.IsActive, request.IsGiftable),
            cancellationToken);
        return result.IsSuccess ? StatusCode(StatusCodes.Status201Created, result.Value) : result.ToActionResult();
    }

    [HttpPut("catalog/{itemId:guid}")]
    [ProducesResponseType<CatalogItemDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateCatalogItem(Guid businessId, Guid itemId, CatalogItemRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        return (await sender.Send(
            new UpdateCatalogItemCommand(
                BusinessId.From(businessId), CatalogItemId.From(itemId), request.Title, request.Description, request.PriceQepik, request.ImageFileId, request.Group,
                request.IsActive, request.IsGiftable),
            cancellationToken)).ToActionResult();
    }

    [HttpDelete("catalog/{itemId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> DeleteCatalogItem(Guid businessId, Guid itemId, [FromQuery] string? reason, CancellationToken cancellationToken) =>
        (await sender.Send(new DeleteCatalogItemCommand(BusinessId.From(businessId), CatalogItemId.From(itemId), reason), cancellationToken)).ToActionResult();

    public sealed record AddStaffRequest(string Email);

    public sealed record SettingsRequest(bool? AcceptsPool, bool? AcceptsNetworkVouchers, long? VoucherMinQepik, long? VoucherMaxQepik);

    public sealed record CatalogItemRequest(
        string Title, string? Description, long PriceQepik, Guid? ImageFileId, string? Group, bool IsActive = true, bool IsGiftable = true);
}
