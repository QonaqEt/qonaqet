/*
 * API client. Tipli interfeyslər və HttpClient servisləri öz generatorumuzla (tools/openapi-gen)
 * `openapi/app-v1.json`-dan yaradılır: `npm run generate:api`. `src/generated/` git-ə düşmür.
 * Snapshot-ı backend testi (AppOpenApiSnapshotTests) canlı sənədlə müqayisə edir.
 */
export * from './lib/config';
export * from './lib/runtime';
export * from './generated/index';
