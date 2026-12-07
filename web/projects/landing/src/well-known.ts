/**
 * Android App Links və iOS Universal Links faylları (`/.well-known/…`, E19-T11). Mobil tətbiq `/g/:token` linkini yalnız sayt
 * onu təsdiqləyəndə açır; tətbiqi olmayan cihazda link brauzerdə landing-in public hədiyyə səhifəsinə gedir.
 * Dəyərlər mühitdən gəlir (repoda sirr yoxdur; şablonlar: mobile/deep-links/). Konfiqurasiya yoxdursa fayllar etibarlı,
 * amma boş JSON-dur — heç bir tətbiq təsdiqlənmir, linklər brauzerdə açılır.
 */
export interface AppLinksConfig {
  /** Android paket adı (flavor-a görə: az.qonaqet.app, az.qonaqet.app.staging, …). */
  androidPackage: string;
  /** Play App Signing (və istəyə görə upload) sertifikatlarının SHA-256 barmaq izləri. */
  androidSha256: string[];
  /** `<TeamID>.<bundleId>` */
  appleAppIds: string[];
  /** Nəzərə alınmayan (format səhvi olan) dəyərlər — server başlayanda xəbərdarlıq kimi yazılır. */
  invalid: string[];
}

export const WELL_KNOWN_PATHS = {
  assetLinks: '/.well-known/assetlinks.json',
  appleAppSiteAssociation: '/.well-known/apple-app-site-association',
} as const;

const SHA256 = /^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/;
const TEAM_ID = /^[A-Z0-9]{10}$/;
const BUNDLE = /^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;

function list(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

/**
 * Mühit dəyişənləri:
 * - `APP_LINKS_ANDROID_PACKAGE` (default `az.qonaqet.app`), `APP_LINKS_ANDROID_SHA256` (vergüllə; `AB:CD:…`, 32 bayt);
 * - `APP_LINKS_APPLE_TEAM_ID` (10 simvol), `APP_LINKS_APPLE_BUNDLE_ID` (default `az.qonaqet.app`).
 */
export function appLinksConfig(env: Record<string, string | undefined>): AppLinksConfig {
  const invalid: string[] = [];
  const androidPackage = env['APP_LINKS_ANDROID_PACKAGE']?.trim() || 'az.qonaqet.app';
  if (!BUNDLE.test(androidPackage)) invalid.push('APP_LINKS_ANDROID_PACKAGE');
  const androidSha256 = list(env['APP_LINKS_ANDROID_SHA256'])
    .map((f) => f.toUpperCase())
    .filter((f) => SHA256.test(f) || (invalid.push('APP_LINKS_ANDROID_SHA256'), false));
  const teamId = env['APP_LINKS_APPLE_TEAM_ID']?.trim().toUpperCase() ?? '';
  const bundleId = env['APP_LINKS_APPLE_BUNDLE_ID']?.trim() || 'az.qonaqet.app';
  if (teamId && !TEAM_ID.test(teamId)) invalid.push('APP_LINKS_APPLE_TEAM_ID');
  if (!BUNDLE.test(bundleId)) invalid.push('APP_LINKS_APPLE_BUNDLE_ID');
  const appleAppIds = teamId && TEAM_ID.test(teamId) && BUNDLE.test(bundleId) ? [`${teamId}.${bundleId}`] : [];
  return {
    androidPackage: BUNDLE.test(androidPackage) ? androidPackage : 'az.qonaqet.app',
    androidSha256,
    appleAppIds,
    invalid: [...new Set(invalid)],
  };
}

/** `assetlinks.json`: barmaq izi yoxdursa boş siyahı (etibarlı, heç nəyi təsdiqləmir). */
export function assetLinks(config: AppLinksConfig): unknown[] {
  if (config.androidSha256.length === 0) return [];
  return [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: { namespace: 'android_app', package_name: config.androidPackage, sha256_cert_fingerprints: config.androidSha256 },
    },
  ];
}

/** `apple-app-site-association`: yalnız `/g/*` (public hədiyyə linki) tətbiqdə açılır. */
export function appleAppSiteAssociation(config: AppLinksConfig): unknown {
  return {
    applinks: {
      details: config.appleAppIds.length === 0 ? [] : [{ appIDs: config.appleAppIds, components: [{ '/': '/g/*', comment: 'Public hədiyyə linki' }] }],
    },
  };
}

/** Yol `/.well-known/…` fayllarından biridirsə onun JSON mətni, yoxsa `null`. */
export function wellKnownDocument(path: string, config: AppLinksConfig): string | null {
  if (path === WELL_KNOWN_PATHS.assetLinks) return JSON.stringify(assetLinks(config));
  if (path === WELL_KNOWN_PATHS.appleAppSiteAssociation) return JSON.stringify(appleAppSiteAssociation(config));
  return null;
}
