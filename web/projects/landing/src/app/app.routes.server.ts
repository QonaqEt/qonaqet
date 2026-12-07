import { RenderMode, type ServerRoute } from '@angular/ssr';

/**
 * Hər sorğuda server render: ana səhifə canlı sayğaclar göstərir, hədiyyə/kampaniya səhifələri dinamikdir.
 * `/developers` statikdir — build zamanı prerender olunur.
 */
export const serverRoutes: ServerRoute[] = [
  { path: 'developers', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Server },
];
