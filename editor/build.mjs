// Builds editor/fidel.vsix, which VS Code, Cursor and similar editors can install.
//   node editor/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { grammar } from './grammar.mjs';

const here = import.meta.dirname, read = (...p) => fs.readFileSync(path.join(here, ...p));
const pkg = JSON.parse(read('vscode', 'package.json'));
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export const files = {
  'extension.vsixmanifest': `<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
<Metadata><Identity Language="en-US" Id="${pkg.name}" Version="${pkg.version}" Publisher="${pkg.publisher}"/><DisplayName>${esc(pkg.displayName)}</DisplayName><Description xml:space="preserve">${esc(pkg.description)}</Description>
<Properties><Property Id="Microsoft.VisualStudio.Code.Engine" Value="${esc(pkg.engines.vscode)}"/></Properties></Metadata>
<Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation><Dependencies/>
<Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/></Assets>
</PackageManifest>`,
  '[Content_Types].xml': '<?xml version="1.0" encoding="utf-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    ['json', 'mjs', 'cjs', 'vsixmanifest'].map((e) => `<Default Extension=".${e}" ContentType="${e === 'vsixmanifest' ? 'text/xml' : 'application/octet-stream'}"/>`).join('') + '</Types>',
  'extension/fidel.tmLanguage.json': JSON.stringify(grammar, null, 1),
  'extension/core/signatures.mjs': read('signatures.mjs'),
};
for (const f of ['package.json', 'extension.cjs', 'language-configuration.json']) files['extension/' + f] = read('vscode', f);
for (const f of ['languages', 'lexer', 'parser', 'compiler', 'formatter']) files[`extension/core/${f}.mjs`] = read('..', 'src', f + '.mjs');

// A .vsix is a zip file.
function zip(entries) {
  const parts = [], index = []; let offset = 0;
  for (const [name, content] of Object.entries(entries)) {
    const raw = Buffer.from(content), data = zlib.deflateRawSync(raw), n = Buffer.from(name);
    const head = Buffer.alloc(26);
    head.writeUInt16LE(20, 0); head.writeUInt16LE(0x800, 2); head.writeUInt16LE(8, 4); head.writeUInt16LE(0x21, 8); // fixed date: same input, same file
    head.writeUInt32LE(zlib.crc32(raw), 10); head.writeUInt32LE(data.length, 14); head.writeUInt32LE(raw.length, 18); head.writeUInt16LE(n.length, 22);
    const central = Buffer.alloc(14); central.writeUInt32LE(offset, 10);
    parts.push(Buffer.from('PK\x03\x04'), head, n, data);
    index.push(Buffer.from('PK\x01\x02\x14\x00'), head, central, n);
    offset += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(index), end = Buffer.alloc(18), count = Object.keys(entries).length;
  end.writeUInt16LE(count, 4); end.writeUInt16LE(count, 6); end.writeUInt32LE(dir.length, 8); end.writeUInt32LE(offset, 12);
  return Buffer.concat([...parts, dir, Buffer.from('PK\x05\x06'), end]);
}

const out = path.join(here, 'fidel.vsix');
fs.writeFileSync(out, zip(files));
console.log(out);
