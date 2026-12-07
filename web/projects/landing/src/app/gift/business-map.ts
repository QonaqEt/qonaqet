import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { type GiftBusinessDto } from '@qonaqet/api-client';

/** Xəritənin kənarlarına əlavə boşluq (dərəcə). */
const PADDING = 0.01;

/** OpenStreetMap embed ünvanı: bütün bizneslərin sərhəd qutusu, tək biznesdə marker. */
export function osmEmbedUrl(businesses: readonly GiftBusinessDto[]): string | null {
  if (businesses.length === 0) return null;
  const lats = businesses.map((b) => b.latitude);
  const lngs = businesses.map((b) => b.longitude);
  const bbox = [Math.min(...lngs) - PADDING, Math.min(...lats) - PADDING, Math.max(...lngs) + PADDING, Math.max(...lats) + PADDING]
    .map((v) => v.toFixed(5))
    .join(',');
  const marker = businesses.length === 1 ? `&marker=${businesses[0].latitude.toFixed(5)},${businesses[0].longitude.toFixed(5)}` : '';
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik${marker}`;
}

/** Bir biznes üçün "Xəritədə aç" linki. */
export function osmLink(business: GiftBusinessDto): string {
  const lat = business.latitude.toFixed(5);
  const lng = business.longitude.toFixed(5);
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;
}

/**
 * Hədiyyənin işləndiyi biznes(lər): xəritə (lazy iframe, referrer ötürülmür — URL-də hədiyyə token-i var) və siyahı.
 * Xəritə yüklənməsə də siyahı və linklər işləyir.
 */
@Component({
  selector: 'qn-business-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (embedUrl(); as url) {
      <iframe
        class="map"
        [src]="url"
        title="Hədiyyənin keçərli olduğu bizneslər xəritədə"
        i18n-title
        loading="lazy"
        referrerpolicy="no-referrer"
        sandbox="allow-scripts allow-same-origin"
      ></iframe>
    }
    <ul class="list">
      @for (business of businesses(); track business.id) {
        <li>
          <strong>{{ business.name }}</strong>
          <span>{{ business.address }}</span>
          <a [href]="link(business)" target="_blank" rel="noopener noreferrer" i18n>Xəritədə aç</a>
        </li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--qn-space-4);
    }
    .map {
      width: 100%;
      aspect-ratio: 16 / 10;
      border: 1px solid var(--qn-color-border-subtle);
      border-radius: var(--qn-radius-md);
      background: var(--qn-color-surface-soft);
    }
    .list {
      display: grid;
      gap: var(--qn-space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: grid;
      gap: var(--qn-space-1);
    }
    span {
      color: var(--qn-color-text-muted);
    }
    a {
      color: inherit;
      font-weight: 600;
    }
  `,
})
export class BusinessMap {
  readonly businesses = input.required<readonly GiftBusinessDto[]>();
  private readonly sanitizer = inject(DomSanitizer);
  /** Ünvan yalnız sabit OSM host-u və rəqəmlərdən qurulur (`osmEmbedUrl`), ona görə etibarlıdır. */
  protected readonly embedUrl = computed(() => {
    const url = osmEmbedUrl(this.businesses());
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });
  protected readonly link = osmLink;
}
