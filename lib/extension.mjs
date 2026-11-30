// ============================================================================
// EXTENSION NAMES — the one rule for naming looks, symbol sets, forms, generators
// and fabrics, and the one place that turns a name into a file. A name is lowercase
// words joined by single hyphens (desert, grim, old-town); it must resolve to a file
// directly inside its extension folder, checked BEFORE anything is imported, so a
// name can never load a module from elsewhere. Containment is checked twice: on the
// path the name spells, and on the real file behind it (a symlink that leads out of
// the folder is refused), and the real file is what gets imported.
// ============================================================================
import { existsSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const NAME_RULE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const LIB = fileURLToPath(new URL('.', import.meta.url));
export const FOLDERS = { look: 'looks', symbols: 'symbols', form: 'forms', generator: 'generators', fabric: 'fabric' };

// JavaScript words a generated function name may not be
const RESERVED = new Set(('break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static implements interface package private protected public await arguments eval undefined NaN Infinity').split(' '));
export const camel = (name) => name.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
export function checkName(kind, name) {
  if (typeof name !== 'string' || !NAME_RULE.test(name)) throw new Error(`invalid ${kind} name '${name}': use lowercase words joined by single hyphens, starting with a letter (e.g. desert, old-town)`);
  if (RESERVED.has(camel(name))) throw new Error(`invalid ${kind} name '${name}': '${camel(name)}' is a reserved word in JavaScript`);
  return name;
}

// The file for an extension, validated and contained: lib/<folder>/<name>.mjs
export function extensionPath(kind, name) {
  checkName(kind, name);
  const dir = path.join(LIB, FOLDERS[kind]), file = path.resolve(dir, `${name}.mjs`);
  if (path.dirname(file) !== path.resolve(dir)) throw new Error(`${kind} '${name}' resolves outside ${dir}`);
  return file;
}
// Import an extension module by name; throws (without importing anything) if the name is bad or missing.
export async function importExtension(kind, name) {
  return import(pathToFileURL(resolveExtension(kind, name)).href);
}
// The real file behind an extension name, after following symlinks; it must still lie
// directly inside the real extension folder.
export function resolveExtension(kind, name) {
  const file = extensionPath(kind, name);
  if (!existsSync(file)) throw new Error(`no ${kind} named '${name}' (expected ${file})`);
  const dir = realpathSync(path.join(LIB, FOLDERS[kind])), real = realpathSync(file);
  if (path.dirname(real) !== dir) throw new Error(`${kind} '${name}' is a link to ${real}, outside ${dir}`);
  return real;
}
