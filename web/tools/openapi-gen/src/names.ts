// Ad çevrilmələri: OpenAPI adlarından etibarlı TypeScript identifikatorları.

function words(value: string): string[] {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter((w) => w.length > 0);
}

export function pascalCase(value: string): string {
  const result = words(value)
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join('');
  return /^[0-9]/.test(result) ? `_${result}` : result || '_';
}

export function camelCase(value: string): string {
  const pascal = pascalCase(value);
  return pascal.startsWith('_') ? pascal : pascal[0]!.toLowerCase() + pascal.slice(1);
}

export function kebabCase(value: string): string {
  return words(value)
    .map((w) => w.toLowerCase())
    .join('-');
}

/** Sxem adı (`Result`1`, `Foo.Bar`) → tip adı. */
export function typeName(schemaName: string): string {
  return pascalCase(schemaName.replace(/`\d+/g, ''));
}

/** Obyekt açarı: identifikator deyilsə dırnağa alınır. */
export function propertyKey(name: string): string {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) ? name : JSON.stringify(name);
}
