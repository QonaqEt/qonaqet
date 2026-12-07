import { appLinksConfig, appleAppSiteAssociation, assetLinks, wellKnownDocument, WELL_KNOWN_PATHS } from './well-known';

const SHA = Array.from({ length: 32 }, (_, i) => i.toString(16).padStart(2, '0')).join(':');

describe('well-known (App Links / Universal Links)', () => {
  it('konfiqurasiya yoxdursa etibarlı, boş JSON: heç bir tətbiq təsdiqlənmir', () => {
    const config = appLinksConfig({});
    expect(assetLinks(config)).toEqual([]);
    expect(appleAppSiteAssociation(config)).toEqual({ applinks: { details: [] } });
    expect(config.invalid).toEqual([]);
  });

  it('mühitdən: paket, SHA-256 (böyük hərflə), Team ID + bundle; yalnız /g/*', () => {
    const config = appLinksConfig({
      APP_LINKS_ANDROID_PACKAGE: 'az.qonaqet.app.staging',
      APP_LINKS_ANDROID_SHA256: `${SHA}, ${SHA.toUpperCase()}`,
      APP_LINKS_APPLE_TEAM_ID: 'abcde12345',
      APP_LINKS_APPLE_BUNDLE_ID: 'az.qonaqet.app.staging',
    });
    expect(assetLinks(config)).toEqual([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: { namespace: 'android_app', package_name: 'az.qonaqet.app.staging', sha256_cert_fingerprints: [SHA.toUpperCase(), SHA.toUpperCase()] },
      },
    ]);
    expect(appleAppSiteAssociation(config)).toEqual({
      applinks: { details: [{ appIDs: ['ABCDE12345.az.qonaqet.app.staging'], components: [{ '/': '/g/*', comment: 'Public hədiyyə linki' }] }] },
    });
  });

  it('format səhvi olan dəyərlər atılır və bildirilir', () => {
    const config = appLinksConfig({ APP_LINKS_ANDROID_SHA256: 'AB:CD, ' + SHA, APP_LINKS_APPLE_TEAM_ID: 'short', APP_LINKS_ANDROID_PACKAGE: 'bad package' });
    expect(config.androidSha256).toEqual([SHA.toUpperCase()]);
    expect(config.androidPackage).toBe('az.qonaqet.app');
    expect(config.appleAppIds).toEqual([]);
    expect(config.invalid.sort()).toEqual(['APP_LINKS_ANDROID_PACKAGE', 'APP_LINKS_ANDROID_SHA256', 'APP_LINKS_APPLE_TEAM_ID']);
  });

  it('yalnız iki dəqiq yol cavablanır', () => {
    const config = appLinksConfig({});
    expect(wellKnownDocument(WELL_KNOWN_PATHS.assetLinks, config)).toBe('[]');
    expect(JSON.parse(wellKnownDocument(WELL_KNOWN_PATHS.appleAppSiteAssociation, config)!)).toEqual({ applinks: { details: [] } });
    expect(wellKnownDocument('/.well-known/assetlinks.json/', config)).toBeNull();
    expect(wellKnownDocument('/.well-known/security.txt', config)).toBeNull();
  });
});
