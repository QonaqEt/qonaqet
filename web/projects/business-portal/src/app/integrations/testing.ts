import type { IntegrationClientDto } from '@qonaqet/api-client';

/** Test məlumatı: biznesə bağlı client. */
export const integrationClient = (over: Partial<IntegrationClientDto> = {}): IntegrationClientDto => ({
  id: 'c1',
  name: 'Kassa POS',
  clientId: 'qc_live_abc',
  ownerType: 'Business',
  ownerId: 'b1',
  businessIds: ['b1'],
  scopes: ['codes:read', 'webhooks'],
  isSandbox: false,
  rateLimitPerMinute: 120,
  createdAt: '2026-12-01T08:00:00Z',
  ...over,
});
