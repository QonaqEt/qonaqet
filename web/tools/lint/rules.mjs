// Workspace lint qaydaları (asılılıqsız). Hər qayda bir fayl mətnini yoxlayır və tapıntılar qaytarır.
// Səbəb: CLAUDE.md → "Dependency policy" (eslint allowlist-də yoxdur) və "Coding rules".

/** @typedef {{ rule: string, line: number, message: string }} Finding */

const HEX_COLOR = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g;
const COLOR_FN = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\s*\(/g;
const FONT_FAMILY = /font-family\s*:\s*([^;}"'`]+|["'][^;}]*)/g;
const LEGACY_DIRECTIVE = /\*ng(?:If|For|Switch(?:Case|Default)?)\b/g;

/** @returns {Finding[]} */
export function checkFile(path, text) {
  const findings = [];
  const isStyleOrTemplate = /\.(css|scss|html|ts)$/.test(path);
  const isCode = /\.ts$/.test(path);
  const isTemplate = /\.(html|ts)$/.test(path);
  const isSpec = /\.spec\.ts$/.test(path);

  const lines = text.split('\n');
  // `@font-face` blokunda `font-family` şriftin adını elan edir (istifadə yox): bu, token-in istinad etdiyi addır.
  let inFontFace = false;
  lines.forEach((line, i) => {
    const n = i + 1;
    if (/@font-face\b/.test(line)) inFontFace = true;
    const fontFaceLine = inFontFace;
    if (inFontFace && line.includes('}')) inFontFace = false;
    if (isStyleOrTemplate && !isSpec) {
      // HTML entity-ləri (&#123;) hex rəng deyil.
      const stripped = line.replace(/&#x?[0-9a-fA-F]+;/g, '');
      for (const m of stripped.matchAll(HEX_COLOR)) {
        // `#` ilə başlayan URL fraqmentləri və id selektorları adətən hərf+rəqəm qarışığıdır;
        // yalnız rəng ola biləcək (hex) uzunluqlar tutulur. Lazım gələrsə `lint-allow-hex` ilə susdurulur.
        if (!line.includes('lint-allow-hex')) {
          findings.push({ rule: 'no-hex-color', line: n, message: `hard-code rəng ${m[0]}: design token işlət (var(--qn-…))` });
        }
      }
      for (const m of line.matchAll(COLOR_FN)) {
        findings.push({ rule: 'no-color-function', line: n, message: `${m[0].trim()}…) rəngi: design token işlət` });
      }
      for (const m of fontFaceLine ? [] : line.matchAll(FONT_FAMILY)) {
        if (!/^\s*var\(--qn-/.test(m[1]) && !/^\s*inherit\b/.test(m[1])) {
          findings.push({ rule: 'no-font-literal', line: n, message: 'şrift yalnız var(--qn-font-family-…) ilə' });
        }
      }
    }
    if (isTemplate) {
      for (const m of line.matchAll(LEGACY_DIRECTIVE)) {
        findings.push({ rule: 'new-control-flow', line: n, message: `${m[0]} əvəzinə @if/@for/@switch` });
      }
    }
    if (isCode) {
      if (/\bNgModule\b/.test(line) && /from '@angular\/core'|@NgModule/.test(line)) {
        findings.push({ rule: 'standalone-only', line: n, message: 'NgModule yoxdur: standalone komponentlər' });
      }
      if (/standalone\s*:\s*false/.test(line)) {
        findings.push({ rule: 'standalone-only', line: n, message: 'standalone: false qadağandır' });
      }
      if (/from ['"]zone\.js|import ['"]zone\.js/.test(line) || /provideZoneChangeDetection/.test(line)) {
        findings.push({ rule: 'zoneless', line: n, message: 'workspace zoneless-dir: zone.js yoxdur' });
      }
      if (/\bconsole\.log\(/.test(line) && !isSpec) {
        findings.push({ rule: 'no-console-log', line: n, message: 'console.log qalmasın' });
      }
    }
  });
  return findings;
}

/** angular.json-dakı qaydalar: polyfills-də zone.js yoxdur, bütün app-lar design-tokens stillərini daxil edir. */
export function checkAngularJson(json) {
  const findings = [];
  for (const [name, project] of Object.entries(json.projects ?? {})) {
    for (const [target, cfg] of Object.entries(project.architect ?? {})) {
      const polyfills = cfg.options?.polyfills ?? [];
      if ([].concat(polyfills).some((p) => String(p).includes('zone.js'))) {
        findings.push({ rule: 'zoneless', line: 0, message: `${name}:${target} polyfills zone.js daxil edir` });
      }
    }
    if (project.projectType === 'application') {
      const styles = project.architect?.build?.options?.styles ?? [];
      if (!styles.includes('projects/design-tokens/src/styles.css')) {
        findings.push({ rule: 'design-tokens', line: 0, message: `${name} design-tokens stillərini daxil etmir` });
      }
    }
  }
  return findings;
}
