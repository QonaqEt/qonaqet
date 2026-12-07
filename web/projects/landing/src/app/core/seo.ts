import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

export interface PageMeta {
  title: string;
  description: string;
  /** Sayt kökünə nisbi yol, məsələn `/reytinq`. */
  path: string;
  /** Open Graph şəkli (sayt kökünə nisbi); yoxdursa ümumi şəkil. */
  image?: string;
  /** Hədiyyə səhifəsi kimi şəxsi səhifələr axtarışa düşmür. */
  noindex?: boolean;
}

const SITE = 'QONAQET';
export const DEFAULT_OG_IMAGE = '/og/default.png';

/** Səhifənin başlığı, təsviri, canonical və Open Graph/Twitter meta-ları (SSR-də HTML-ə yazılır). */
@Injectable({ providedIn: 'root' })
export class Seo {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  set(page: PageMeta): void {
    const fullTitle = page.title === SITE ? SITE : `${page.title} — ${SITE}`;
    const origin = this.document.location?.origin ?? '';
    const url = origin + page.path;
    const image = origin + (page.image ?? DEFAULT_OG_IMAGE);
    this.title.setTitle(fullTitle);
    this.meta.updateTag({ name: 'description', content: page.description });
    this.meta.updateTag({ name: 'robots', content: page.noindex ? 'noindex, nofollow' : 'index, follow' });
    this.meta.updateTag({ property: 'og:site_name', content: SITE });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ property: 'og:locale', content: 'az_AZ' });
    this.meta.updateTag({ property: 'og:title', content: fullTitle });
    this.meta.updateTag({ property: 'og:description', content: page.description });
    this.meta.updateTag({ property: 'og:image', content: image });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.setCanonical(page.noindex ? null : url);
    if (!page.noindex) this.meta.updateTag({ property: 'og:url', content: url });
    else this.meta.removeTag("property='og:url'");
  }

  private setCanonical(url: string | null): void {
    let link = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!url) {
      link?.remove();
      return;
    }
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }
}
