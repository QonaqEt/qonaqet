import { hasAnyRole } from './roles';

describe('hasAnyRole', () => {
  it('ən azı bir rol uyğun gəlirsə true', () => {
    expect(hasAnyRole(['User', 'BusinessStaff'], ['BusinessOwner', 'BusinessStaff'])).toBe(true);
  });

  it('heç biri uyğun deyilsə false', () => {
    expect(hasAnyRole(['User'], ['Admin'])).toBe(false);
  });
});
