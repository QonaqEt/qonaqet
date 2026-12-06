import { campaign } from '../testing/fixtures';
import { emptyCampaign, slugify, toCampaignDraft, toCampaignInput, validateCampaign } from './campaign-form';

describe('campaign-form', () => {
  it('Bakı günləri ilə gidiş-dönüş: son gün eksklüziv bitişə çevrilir', () => {
    const draft = toCampaignDraft(campaign());
    expect(draft.startDate).toBe('2027-03-15');
    expect(draft.endDate).toBe('2027-03-21');
    expect(draft.goal).toBe('5000,00');
    const input = toCampaignInput(draft);
    expect(input.startsAt).toBe('2027-03-14T20:00:00.000Z');
    expect(input.endsAt).toBe('2027-03-21T20:00:00.000Z');
    expect(input.goalQepik).toBe(500000);
  });

  it('doğrulama', () => {
    const errors = validateCampaign({ ...emptyCampaign(), slug: 'Pis Slug', startDate: '2027-03-10', endDate: '2027-03-01', goal: '0' });
    expect(Object.keys(errors).sort()).toEqual(['categoryId', 'endDate', 'goal', 'slug', 'title']);
  });

  it('slugify Azərbaycan hərflərini latına çevirir', () => {
    expect(slugify('Şəhid ailələrinə Çay süfrəsi!')).toBe('sehid-ailelerine-cay-sufresi');
    expect(slugify('27 Sentyabr — Anım Günü')).toBe('27-sentyabr-anim-gunu');
  });
});
