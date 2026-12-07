import { RenderMode, type ServerRoute } from '@angular/ssr';

/**
 * Hər sorğuda server render: ana səhifə canlı sayğaclar göstərir, hədiyyə/kampaniya səhifələri dinamikdir.
 * `/developers` və hüquqi səhifələr statikdir — build zamanı prerender olunur.
 */
export const serverRoutes: ServerRoute[] = [
  { path: 'developers', renderMode: RenderMode.Prerender },
  { path: 'mexfilik', renderMode: RenderMode.Prerender },
  { path: 'istifade-sertleri', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Server },
];
