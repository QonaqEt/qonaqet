import { TestBed } from '@angular/core/testing';
import { API_BASE_URL, provideApiBaseUrl } from './config';

describe('provideApiBaseUrl', () => {
  it('sondakı slash-ları atır', () => {
    TestBed.configureTestingModule({ providers: [provideApiBaseUrl('http://localhost:5080//')] });
    expect(TestBed.inject(API_BASE_URL)).toBe('http://localhost:5080');
  });
});
