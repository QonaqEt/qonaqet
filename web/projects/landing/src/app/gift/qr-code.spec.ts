import { TestBed } from '@angular/core/testing';
import { QUIET_ZONE, QrCode, qrPath } from './qr-code';

describe('qrPath', () => {
  it('ardıcıl tünd modulları bir düzbucaqlıda birləşdirir və kənar boşluğu əlavə edir', () => {
    const path = qrPath({ version: 1, size: 3, rows: ['110', '001', '000'] });
    expect(path).toBe(`M${QUIET_ZONE} ${QUIET_ZONE}h2v1h-2zM${QUIET_ZONE + 2} ${QUIET_ZONE + 1}h1v1h-1z`);
  });

  it('boş matrisdə path boşdur', () => {
    expect(qrPath({ version: 1, size: 2, rows: ['00', '00'] })).toBe('');
  });
});

describe('QrCode', () => {
  it('viewBox kənar boşluqla birlikdədir və ad oxunur', () => {
    const fixture = TestBed.createComponent(QrCode);
    fixture.componentRef.setInput('matrix', { version: 1, size: 21, rows: Array(21).fill('1'.repeat(21)) });
    fixture.componentRef.setInput('label', 'Hədiyyənin QR kodu');
    fixture.detectChanges();
    const svg = (fixture.nativeElement as HTMLElement).querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 29 29');
    expect(svg.getAttribute('aria-label')).toBe('Hədiyyənin QR kodu');
    expect(svg.getAttribute('role')).toBe('img');
  });
});
