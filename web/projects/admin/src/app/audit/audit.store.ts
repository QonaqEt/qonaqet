import { Injectable, inject, signal } from '@angular/core';
import { AdminModerationApi, type AuditLogDto } from '@qonaqet/api-client';
import { PagedList } from '../shared/paged-list';

export interface AuditFilter {
  entityType: string;
  entityId: string;
  actorId: string;
  action: string;
  from: string;
  to: string;
}

export const EMPTY_AUDIT_FILTER: AuditFilter = { entityType: '', entityId: '', actorId: '', action: '', from: '', to: '' };

/** Audit log (append-only): kim, nə vaxt, hansı obyektdə nə etdi. */
@Injectable()
export class AuditStore {
  private readonly api = inject(AdminModerationApi);

  readonly filter = signal<AuditFilter>(EMPTY_AUDIT_FILTER);
  readonly list = new PagedList<AuditLogDto>((page, pageSize) => {
    const f = this.filter();
    return this.api.auditLogs({
      entityType: f.entityType.trim() || undefined,
      entityId: f.entityId.trim() || undefined,
      actorId: f.actorId.trim() || undefined,
      action: f.action.trim() || undefined,
      from: f.from ? `${f.from}T00:00:00+04:00` : undefined,
      to: f.to ? `${f.to}T23:59:59+04:00` : undefined,
      page,
      pageSize,
    });
  });
}
