// Vite has finished writing the app and its versioned lazy chunks at this point.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

export function writeServiceWorker(output, templatePath) {
  const entries = ['index.html', 'manifest.webmanifest', 'assets/rotunda/landing-background.png', 'assets/rotunda/cathedral-loading.png'];
  for (const name of readdirSync(new URL('assets/', output), { withFileTypes: true })) {
    if (name.isFile() && /\.(?:js|css|png|wasm|webp)$/.test(name.name)) entries.push('assets/' + name.name);
  }
  for (const folder of ['icons', 'assets/gallery', 'assets/surfaces', 'assets/screen-posters']) {
    for (const name of readdirSync(new URL(folder + '/', output))) entries.push([folder, name].join('/'));
  }

  const template = readFileSync(templatePath, 'utf8');
  const hash = createHash('sha256').update(template);
  for (const entry of entries.sort()) hash.update(entry).update(readFileSync(new URL(entry, output)));
  const worker = template.replace('__BUILD_ID__', hash.digest('hex').slice(0, 16))
    .replace('/* PRECACHE */ []', JSON.stringify(entries));
  writeFileSync(new URL('sw.js', output), worker);
}
