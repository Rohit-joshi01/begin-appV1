/**
 * Exports every drawing in the web app to the repository's `assest/` folder:
 *   assest/svg/<group>/<name>.svg   standalone SVG, colour tokens replaced by their hex values
 *   assest/png/<group>/<name>.png   transparent PNG, at least 512 px on the long side
 *   assest/README.md                the list of files
 * The drawings are rendered from the React components (scripts/asset-catalog.tsx), so the files
 * always match what the app shows. Run: pnpm --filter @begin/web assets:export
 */
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import type { AssetEntry } from './asset-catalog';

const webDir = fileURLToPath(new URL('..', import.meta.url));
const repoDir = join(webDir, '..', '..');
const outDir = join(repoDir, 'assest');

/** `--color-ink: #141414;` → { ink: '#141414' } */
async function colourTokens(): Promise<Map<string, string>> {
  const css = await readFile(join(webDir, 'src/styles/tokens.css'), 'utf8');
  const map = new Map<string, string>();
  for (const m of css.matchAll(/--color-([\w-]+):\s*([^;]+);/g)) {
    const [, name, value] = m;
    if (name && value) map.set(name, value.trim());
  }
  return map;
}

/** Make a rendered component a standalone file: real colours, no app-only attributes. */
export function standalone(svg: string, colours: Map<string, string>): string {
  let out = svg.replace(/var\(--color-([\w-]+)\)/g, (whole, name: string) => {
    const value = colours.get(name);
    if (!value) throw new Error(`Unknown colour token ${whole}`);
    return value;
  });
  out = out
    .replace(/ class="[^"]*"/g, '')
    .replace(/ data-[\w-]+="[^"]*"/g, '')
    .replace(/ aria-hidden="true"/g, '')
    .replace(/ style="--phase:[^"]*"/g, '');
  const root = /^<svg[^>]*>/.exec(out)?.[0];
  if (!root) throw new Error('Not an SVG');
  let head = root;
  if (!head.includes('xmlns='))
    head = head.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  const box = /viewBox="([^"]+)"/.exec(head)?.[1]?.split(/\s+/).map(Number);
  if (box?.length === 4 && !/ width="/.test(head)) {
    head = head.replace('<svg', `<svg width="${String(box[2])}" height="${String(box[3])}"`);
  }
  return `${out.replace(root, head)}\n`;
}

function size(svg: string): { w: number; h: number } {
  const w = Number(/ width="([\d.]+)"/.exec(svg)?.[1] ?? 0);
  const h = Number(/ height="([\d.]+)"/.exec(svg)?.[1] ?? 0);
  return { w: w || 100, h: h || 100 };
}

async function main() {
  const vite = await createServer({
    root: webDir,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false },
    resolve: { alias: { '~': join(webDir, 'src') } },
    css: { modules: { localsConvention: 'camelCaseOnly' } },
  });
  let assets: AssetEntry[];
  try {
    const mod = (await vite.ssrLoadModule('/scripts/asset-catalog.tsx')) as {
      renderAssets: () => AssetEntry[];
    };
    assets = mod.renderAssets();
  } finally {
    await vite.close();
  }

  const colours = await colourTokens();
  const files: { group: string; name: string; about: string; svg: string }[] = assets.map((a) => ({
    ...a,
    svg: standalone(a.svg, colours),
  }));
  files.unshift({
    group: 'brand',
    name: 'favicon',
    about: 'Browser tab icon (apps/web/public/brand/favicon.svg).',
    svg: await readFile(join(webDir, 'public/brand/favicon.svg'), 'utf8'),
  });

  // Only the folders this script owns are replaced; anything else in assest/ is left alone.
  await rm(join(outDir, 'svg'), { recursive: true, force: true });
  await rm(join(outDir, 'png'), { recursive: true, force: true });

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ deviceScaleFactor: 2 });
    for (const f of files) {
      const svgPath = join(outDir, 'svg', f.group, `${f.name}.svg`);
      const pngPath = join(outDir, 'png', f.group, `${f.name}.png`);
      await mkdir(dirname(svgPath), { recursive: true });
      await mkdir(dirname(pngPath), { recursive: true });
      await writeFile(svgPath, f.svg);
      if (f.name === 'favicon') await copyFile(join(webDir, 'public/brand/favicon.svg'), svgPath);

      // Draw at ≥ 256 CSS px on the long side, so ≥ 512 px in the 2× PNG.
      const { w, h } = size(f.svg);
      const scale = Math.max(1, 256 / Math.max(w, h));
      const src = `data:image/svg+xml;base64,${Buffer.from(f.svg).toString('base64')}`;
      await page.setContent(
        `<body style="margin:0;background:transparent"><img id="a" src="${src}" width="${String(Math.round(w * scale))}" height="${String(Math.round(h * scale))}" style="display:block"></body>`,
      );
      await page.locator('#a').evaluate((img: HTMLImageElement) => img.decode());
      await page.locator('#a').screenshot({ path: pngPath, omitBackground: true });
    }
  } finally {
    await browser.close();
  }

  const groups = [...new Set(files.map((f) => f.group))];
  const readme = [
    '# Begin assets',
    '',
    'Every drawing the web app shows, as standalone files. Generated by',
    '`pnpm --filter @begin/web assets:export` from the React components in',
    '`apps/web/src/components/illustrations/` (the list is `apps/web/scripts/asset-catalog.tsx`).',
    'Edit the components and re-run the script; do not edit these files by hand.',
    '',
    '- `svg/`: vector files, colours as hex values.',
    '- `png/`: transparent PNGs, at least 512 px on the long side.',
    '',
    'Interface icons (arrows, search, menus) come from the `lucide-react` icon library and are',
    'not copied here.',
    '',
    ...groups.flatMap((g) => [
      `## ${g}`,
      '',
      ...files.filter((f) => f.group === g).map((f) => `- \`${g}/${f.name}\`: ${f.about}`),
      '',
    ]),
  ].join('\n');
  await writeFile(join(outDir, 'README.md'), readme);

  console.log(
    `Exported ${String(files.length)} drawings (${String(files.length * 2)} files) to ${relative(process.cwd(), outDir) || outDir}`,
  );
}

await main();
