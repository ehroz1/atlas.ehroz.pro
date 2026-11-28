#!/usr/bin/env node
/**
 * Prints the slugs of scheduled articles whose time has come but which are
 * not on the live site yet (checked over HTTP). Used by
 * .github/workflows/scheduled-publish.yml to decide whether to rebuild.
 *
 *   node scripts/due-articles.mjs [--site https://atlas.ehroz.pro]
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dir = path.join(root, 'src/content/articles');
const siteArg = process.argv.indexOf('--site');
const site = (siteArg > 0 ? process.argv[siteArg + 1] : 'https://atlas.ehroz.pro').replace(/\/$/, '');
const DAY = 864e5;

const due = [];
for (const slug of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
  const file = path.join(dir, slug, 'en.md');
  if (!fs.existsSync(file)) continue;
  const fm = fs.readFileSync(file, 'utf8').match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
  if (/^draft:\s*true/m.test(fm)) continue;
  const raw = fm.match(/^published:\s*"?([^"\n]+)"?/m)?.[1];
  const at = raw ? new Date(raw).getTime() : NaN;
  // only articles that went due in the last 2 days: older ones are either live or broken for another reason
  if (!(at <= Date.now() && Date.now() - at < 2 * DAY)) continue;
  const res = await fetch(`${site}/blog/${slug}/`, { method: 'HEAD', redirect: 'follow' }).catch(() => null);
  if (!res || res.status === 404) due.push(slug);
}
console.log(due.join(' '));
