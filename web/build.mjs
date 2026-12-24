// Builds the browser version into docs/, from the same source as the program and the guide.
//   node web/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { join } from '../standalone/bundle.mjs';

const root = path.resolve(import.meta.dirname, '..'), read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');
const GITHUB = 'https://github.com/finottech/fidel/blob/main/';

// What the engine imports that browsers do not have. Everything that would use it is replaced in web/engine.mjs.
const swap = {
  'node:fs': '{ constants: {} }', 'node:path': '{}', 'node:tty': '{ isatty: () => false }', 'node:worker_threads': '{}',
  'node:v8': '{ getHeapStatistics: () => ({ used_heap_size: self.fidelMemory() }), setFlagsFromString() {} }',
  'node:vm': '{ runInNewContext: () => () => {} }',
  'node:crypto': '{ randomInt: (low, high) => self.fidelRandom(low, high) }',
  './pqc.mjs': '{ Keys: class {} }', './network.mjs': '{}', './windows.mjs': '{ windows: false, windowsConsole: false }',
};

// The guide uses a small part of Markdown. Everything is escaped first, so its text can never become markup by accident.
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const inline = (s) => esc(s).split(/(`[^`]+`)/).map((p) => (p.startsWith('`') && p.length > 1 ? `<code>${p.slice(1, -1)}</code>`
  : p.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'))).join('')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, to) => {
    if (to.startsWith('../')) to = GITHUB + to.slice(3);
    if (!to.startsWith('https://')) throw new Error(`link not understood: ${to}`);
    return `<a href="${to}" target="_blank" rel="noopener">${text}</a>`;
  });
const ONLY_DOWNLOADED = /ቆልፍ|ክፈት\(|መስጥር|ፈርም|አገልግል|አምጣ/;

function blocks(lines) {
  let html = '', i = 0;
  const while_ = (test) => { const from = i; while (i < lines.length && test(lines[i])) i++; return lines.slice(from, i); };
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim() || l.startsWith('<!-- ')) i++;
    else if (l.startsWith('```')) {
      const kind = l.slice(3); i++;
      const code = while_((x) => x !== '```').join('\n'); i++;
      if (kind === 'fidel') html += `<div class="example"><pre class="code"><code>${esc(code)}</code></pre>${ONLY_DOWNLOADED.test(code) ? '' : '<button type="button" class="try">ሞክሩት</button>'}</div>`;
      else html += `<figure class="result"><figcaption>ውጤት</figcaption><pre>${esc(code)}</pre></figure>`;
    } else if (l.startsWith('### ')) { html += `<h3>${inline(l.slice(4))}</h3>`; i++; }
    else if (l.startsWith('|')) {
      const rows = while_((x) => x.startsWith('|')).map((r) => r.slice(1, -1).split('|').map((c) => inline(c.trim())));
      html += `<div class="table"><table><thead><tr>${rows[0].map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.slice(2).map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    } else if (l.startsWith('>')) html += `<blockquote>${blocks(while_((x) => x.startsWith('>')).map((x) => x.replace(/^> ?/, '')))}</blockquote>`;
    else if (l.startsWith('- ')) html += `<ul>${while_((x) => x.startsWith('- ') || x.startsWith('<!-- ')).filter((x) => x.startsWith('- ')).map((x) => `<li>${inline(x.slice(2))}</li>`).join('')}</ul>`;
    else if (/^\d+\. /.test(l)) html += `<ol>${while_((x) => /^\d+\. /.test(x)).map((x) => `<li>${inline(x.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`;
    else if (l === '<details><summary>መልስ</summary>') { i++; html += `<details><summary>መልስ</summary>${blocks(while_((x) => x !== '</details>'))}</details>`; i++; }
    else if (/^[<#]/.test(l)) throw new Error(`line not understood: ${l}`);
    else html += `<p>${inline(while_((x) => x.trim() && !/^([-|>#<`]|\d+\. )/.test(x) || x.startsWith('`') && !x.startsWith('```')).join(' '))}</p>`;
  }
  return html;
}
export function lessons(guide = read('docs', 'guide.am.md')) {
  const text = guide.replace(/<!-- download -->[\s\S]*?<!-- \/download -->\n?/g, '').replace(/<!-- web: (.*) -->/g, '$1').replace(/^(\*\*.*)$/gm, '$1');
  const [intro, ...rest] = text.split(/^## /m);
  return rest.map((part, i) => {
    const [head, ...lines] = part.split('\n'), title = head.replace(/^\d+\. /, '');
    return `<section class="lesson" id="lesson-${i + 1}" data-title="${esc(title)}"${i ? ' hidden' : ''}><h2>${esc(title)}</h2>${i ? '' : blocks(intro.split('\n').slice(1))}${blocks(lines)}</section>`;
  });
}

export function build() {
  const parts = lessons();
  return {
    'index.html': read('web', 'index.html').replace('<!--LESSONS-->', () => parts.join('\n')),
    'style.css': read('web', 'style.css'),
    'app.js': join(path.join(root, 'web', 'app.mjs'), {}),
    'engine.js': join(path.join(root, 'web', 'engine.mjs'), swap),
    '.nojekyll': '',
  };
}
if (process.argv[1] === import.meta.filename) {
  for (const [name, text] of Object.entries(build())) { fs.writeFileSync(path.join(root, 'docs', name), text); console.log(`docs/${name}  ${Math.ceil(Buffer.byteLength(text) / 1024)} KB`); }
}
