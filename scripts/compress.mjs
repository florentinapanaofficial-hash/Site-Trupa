/**
 * Post-build: minifică fișierele .js copiate din public/ în dist/client
 * (bundle-urile Astro din /_astro/ sunt deja minificate de Vite).
 * Compresia gzip/brotli o face Cloudflare la edge, deci nu mai generăm .gz/.br.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { transformSync } from 'esbuild';

const DIST = 'dist/client';

async function walk(dir) {
    const entries = await readdir(dir, { withFileTypes: true });
    const files = [];
    for (const e of entries) {
        const full = join(dir, e.name);
        if (e.isDirectory()) files.push(...await walk(full));
        else if (extname(e.name).toLowerCase() === '.js') files.push(full);
    }
    return files;
}

const files = await walk(DIST);
let totalSaved = 0;

for (const file of files) {
    const src = await readFile(file, 'utf8');
    const { code } = transformSync(src, { minify: true, loader: 'js' });
    await writeFile(file, code);
    totalSaved += Buffer.byteLength(src) - Buffer.byteLength(code);
}

console.log(`✓ ${files.length} fișiere JS minificate, ${(totalSaved / 1024).toFixed(1)} KB economisiți`);