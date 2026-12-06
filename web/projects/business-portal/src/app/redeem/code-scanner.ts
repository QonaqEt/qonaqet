import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { Button } from '@qonaqet/ui';

/** Shape Detection API (Chrome/Edge); TypeScript DOM kitabxanasında hələ yoxdur. */
interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}
type BarcodeDetectorCtor = new (options: { formats: string[] }) => BarcodeDetectorLike;

/** Brauzer kamera ilə skan edə bilirmi (BarcodeDetector + getUserMedia). */
export function cameraScanSupported(win: Window = window): boolean {
  return 'BarcodeDetector' in win && !!win.navigator.mediaDevices?.getUserMedia;
}

type ScannerState = 'off' | 'starting' | 'scanning' | 'unsupported' | 'denied';

/**
 * Webcam QR skaneri: `BarcodeDetector` + `getUserMedia`. İlk tanınan kodu `detected` ilə verir və kameranı bağlayır.
 * Dəstək yoxdursa və ya icazə verilməyibsə əl ilə giriş aydın təklif olunur (kod sahəsi həmişə görünür).
 */
@Component({
  selector: 'qn-code-scanner',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (state()) {
      @case ('unsupported') {
        <p class="hint" role="status">
          Bu brauzer kamera ilə skan etməyi dəstəkləmir. Kodu yuxarıdakı sahəyə yazın və ya USB skanerdən istifadə edin.
        </p>
      }
      @case ('denied') {
        <p class="hint" role="status">Kameraya icazə verilmədi. Kodu əl ilə yazın və ya USB skanerdən istifadə edin.</p>
        <button qnButton type="button" (click)="start()">Yenidən cəhd et</button>
      }
      @case ('off') {
        <button qnButton type="button" (click)="start()">Kamera ilə skan et</button>
      }
      @default {
        <div class="camera">
          <video #video muted playsinline aria-label="Kamera görüntüsü: QR kodu çərçivəyə tutun"></video>
          <button qnButton variant="ghost" type="button" (click)="stop()">Kameranı bağla</button>
        </div>
      }
    }
  `,
  styles: `
    .camera {
      display: grid;
      gap: var(--qn-space-3);
      justify-items: start;
    }
    video {
      width: min(100%, 28rem);
      aspect-ratio: 4 / 3;
      border-radius: var(--qn-radius-md);
      background: var(--qn-color-brand-plum);
      object-fit: cover;
    }
    .hint {
      margin: 0;
      color: var(--qn-color-text-muted);
    }
  `,
})
export class CodeScanner {
  readonly detected = output<string>();

  protected readonly state = signal<ScannerState>(cameraScanSupported() ? 'off' : 'unsupported');
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  private stream: MediaStream | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  async start(): Promise<void> {
    if (!cameraScanSupported()) {
      this.state.set('unsupported');
      return;
    }
    this.state.set('starting');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch {
      this.state.set('denied');
      return;
    }
    this.state.set('scanning');
    // Video elementi state dəyişdikdən sonra render olunur.
    await new Promise((resolve) => setTimeout(resolve));
    const video = this.video()?.nativeElement;
    if (!video || !this.stream) return;
    video.srcObject = this.stream;
    await video.play().catch(() => undefined);
    const Detector = (window as unknown as { BarcodeDetector: BarcodeDetectorCtor }).BarcodeDetector;
    this.scan(new Detector({ formats: ['qr_code'] }), video);
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    if (this.state() === 'scanning' || this.state() === 'starting') this.state.set('off');
  }

  private scan(detector: BarcodeDetectorLike, video: HTMLVideoElement): void {
    this.timer = setTimeout(async () => {
      if (!this.stream) return;
      const found = await detector.detect(video).catch(() => [] as DetectedBarcode[]);
      const value = found.find((code) => code.rawValue.trim())?.rawValue.trim();
      if (value) {
        this.stop();
        this.detected.emit(value);
        return;
      }
      this.scan(detector, video);
    }, 250);
  }
}
