import type { VerificationStatus } from '@qonaqet/api-client';

export const STATUS_LABELS: Record<VerificationStatus, string> = {
  Pending: 'Gözləyir',
  Approved: 'Təsdiqlənib',
  Rejected: 'Rədd edilib',
};
