using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Common;
using Qonaqet.Infrastructure.Web;

namespace Qonaqet.Infrastructure.Persistence.Postgres.Repositories;

/// <summary><c>audit_logs</c>-dakı <see cref="PartnerAuditMiddleware"/> yazıları (indeks: <c>actor_id, created_at</c>).</summary>
public sealed class PartnerRequestLog(QonaqetDbContext context) : IPartnerRequestLog
{
    public async Task<PagedResult<PartnerRequestLogItem>> ListAsync(Guid clientId, PageRequest page, CancellationToken cancellationToken)
    {
        var query = context.AuditLogs.AsNoTracking()
            .Where(a => a.ActorId == clientId && a.ActorType == PartnerAuditMiddleware.ActorType && a.Action == PartnerAuditMiddleware.Action);
        var total = await query.LongCountAsync(cancellationToken).ConfigureAwait(false);
        var rows = await query.OrderByDescending(a => a.CreatedAt).Skip(page.Skip).Take(page.PageSize).ToListAsync(cancellationToken).ConfigureAwait(false);
        return new PagedResult<PartnerRequestLogItem>([.. rows.Select(r => Map(r.Id, r.CreatedAt, r.Data))], total);
    }

    private static PartnerRequestLogItem Map(Guid id, DateTimeOffset at, string data)
    {
        using var json = JsonDocument.Parse(data);
        var root = json.RootElement;
        string? Text(string name) => root.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
        var status = root.TryGetProperty("status", out var s) && s.TryGetInt32(out var code) ? code : 0;
        return new PartnerRequestLogItem(id, at, Text("method") ?? "?", Text("route") ?? "?", status, Text("correlationId"));
    }
}
