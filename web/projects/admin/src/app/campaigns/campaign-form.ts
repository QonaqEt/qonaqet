import type { CampaignDto, CampaignInput } from '@qonaqet/api-client';
import { addDays, bakuDate, parseAznToQepik, qepikToAznInput } from '@qonaqet/util';

/** Kampaniya formasının mətn vəziyyəti: tarixlər Bakı günü (YYYY-MM-DD), məqsəd AZN mətni. */
export interface CampaignDraft {
  title: string;
  slug: string;
  description: string;
  categoryId: string;
  startDate: string;
  endDate: string;
  goal: string;
  corporateId: string;
}

export type CampaignErrors = Partial<Record<keyof CampaignDraft, string>>;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_GOAL_QEPIK = 100_000_000;

export function emptyCampaign(): CampaignDraft {
  return { title: '', slug: '', description: '', categoryId: '', startDate: '', endDate: '', goal: '', corporateId: '' };
}

/** Bakı gününün başlanğıcı (UTC ISO). */
function bakuStart(date: string): string {
  return new Date(`${date}T00:00:00+04:00`).toISOString();
}

export function toCampaignDraft(campaign: CampaignDto): CampaignDraft {
  return {
    title: campaign.title,
    slug: campaign.slug,
    description: campaign.description,
    categoryId: campaign.categoryId,
    startDate: bakuDate(new Date(campaign.startsAt)),
    // endsAt eksklüzivdir (son günün ertəsi 00:00): formada son gün göstərilir.
    endDate: bakuDate(new Date(new Date(campaign.endsAt).getTime() - 1)),
    goal: qepikToAznInput(campaign.goalQepik),
    corporateId: campaign.corporateId ?? '',
  };
}

export function validateCampaign(d: CampaignDraft): CampaignErrors {
  const e: CampaignErrors = {};
  if (!d.title.trim()) e.title = 'Başlığı yazın.';
  else if (d.title.trim().length > 120) e.title = 'Ən çox 120 simvol.';
  if (d.slug.length < 3 || d.slug.length > 80 || !SLUG.test(d.slug)) e.slug = 'Kiçik latın hərfləri, rəqəmlər və tire; 3–80 simvol.';
  if (d.description.length > 2000) e.description = 'Ən çox 2000 simvol.';
  if (!d.categoryId) e.categoryId = 'Kateqoriya seçin.';
  if (!d.startDate) e.startDate = 'Başlama tarixini seçin.';
  if (!d.endDate) e.endDate = 'Bitmə tarixini seçin.';
  else if (d.startDate && d.endDate < d.startDate) e.endDate = 'Bitmə tarixi başlamadan əvvəl ola bilməz.';
  const goal = parseAznToQepik(d.goal);
  if (goal === null || goal <= 0) e.goal = 'Məqsədi AZN ilə yazın, məs. 5000.';
  else if (goal > MAX_GOAL_QEPIK) e.goal = 'Məqsəd çox böyükdür.';
  return e;
}

export function toCampaignInput(d: CampaignDraft): CampaignInput {
  return {
    title: d.title.trim(),
    slug: d.slug,
    description: d.description.trim() || null,
    categoryId: d.categoryId,
    startsAt: bakuStart(d.startDate),
    endsAt: bakuStart(addDays(d.endDate, 1)),
    goalQepik: parseAznToQepik(d.goal)!,
    corporateId: d.corporateId || null,
  };
}

/** Başlıqdan slug təklifi (Azərbaycan hərfləri latına). */
export function slugify(title: string): string {
  const map: Record<string, string> = { ə: 'e', ı: 'i', ö: 'o', ü: 'u', ğ: 'g', ş: 's', ç: 'c', i̇: 'i' };
  return title
    .toLocaleLowerCase('az')
    .replace(/[əıöüğşç]/g, (c) => map[c] ?? c)
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
