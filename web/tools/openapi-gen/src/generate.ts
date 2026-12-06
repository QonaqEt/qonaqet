// OpenAPI sənədi → fayllar (yaddaşda). Fayl sisteminə cli.ts yazır.
import type { OpenApiDocument } from './openapi.ts';
import { typeName } from './names.ts';
import { generateServices } from './services.ts';
import { declaration } from './types.ts';

export interface GeneratedFile {
  path: string;
  content: string;
}

const BANNER = '// Generasiya olunub: tools/openapi-gen. Əl ilə dəyişmə — `npm run generate:api`.\n';

export function generate(document: OpenApiDocument): GeneratedFile[] {
  if (!/^3\./.test(document.openapi ?? '')) {
    throw new Error(`OpenAPI 3.x gözlənilir, gələn: ${document.openapi}`);
  }
  const schemas = document.components?.schemas ?? {};
  const names = new Map<string, string>();
  for (const name of Object.keys(schemas)) {
    const type = typeName(name);
    const clash = names.get(type);
    if (clash) throw new Error(`"${name}" və "${clash}" eyni tip adını verir: ${type}`);
    names.set(type, name);
  }

  const declarations = [...names.keys()].sort().map((type) => declaration(type, schemas[names.get(type)!]!));
  const models = `${BANNER}${document.info?.title ? `// ${document.info.title} ${document.info.version ?? ''}`.trimEnd() + '\n' : ''}\n${declarations.join('\n\n')}\n`;

  const services = generateServices(document.paths ?? {});
  const index =
    BANNER +
    "export * from './models';\n" +
    services.map((s) => `export { ${s.className} } from './${s.fileName.replace(/\.ts$/, '')}';`).join('\n') +
    '\n';

  return [
    { path: 'models.ts', content: models },
    ...services.map((s) => ({ path: s.fileName, content: BANNER + s.content })),
    { path: 'index.ts', content: index },
  ];
}
