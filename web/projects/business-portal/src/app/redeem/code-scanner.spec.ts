import { TestBed } from '@angular/core/testing';
import { CodeScanner, cameraScanSupported } from './code-scanner';

describe('CodeScanner', () => {
  afterEach(() => {
    delete (window as unknown as Record<string, unknown>)['BarcodeDetector'];
    vi.unstubAllGlobals();
  });

  it('BarcodeDetector yoxdursa əl ilə giriş təklif edir', async () => {
    const fixture = TestBed.createComponent(CodeScanner);
    await fixture.whenStable();
    expect(cameraScanSupported()).toBe(false);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('kodu yuxarıdakı sahəyə yazın'.replace('kodu', 'Kodu'));
  });

  it('kamera ilə ilk QR-u verir və kameranı bağlayır; icazə verilməsə izah edir', async () => {
    const stop = vi.fn();
    const getUserMedia = vi.fn().mockResolvedValueOnce({ getTracks: () => [{ stop }] }).mockRejectedValueOnce(new Error('denied'));
    vi.stubGlobal('navigator', { ...navigator, mediaDevices: { getUserMedia } });
    let calls = 0;
    (window as unknown as Record<string, unknown>)['BarcodeDetector'] = class {
      detect = () => Promise.resolve(++calls < 2 ? [] : [{ rawValue: ' Z3X9 ' }]);
    };
    HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);

    const fixture = TestBed.createComponent(CodeScanner);
    const codes: string[] = [];
    fixture.componentInstance.detected.subscribe((c) => codes.push(c));
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    root.querySelector('button')!.click();
    await vi.waitFor(() => expect(codes).toEqual(['Z3X9']), { timeout: 2000 });
    expect(stop).toHaveBeenCalled();
    await fixture.whenStable();
    expect(root.textContent).toContain('Kamera ilə skan et');

    root.querySelector('button')!.click();
    await vi.waitFor(() => expect(root.textContent).toContain('Kameraya icazə verilmədi'));
  });
});
