/**
 * Smoke test pentru build-ul Cloudflare: pornește `wrangler dev` (workerd local) peste
 * dist/ și verifică headerele statice, redirecturile, paginile SSR, Server Island-ul și
 * API-urile. Supabase (PostgREST) și Resend sunt simulate de un server HTTP local.
 *
 * Rulare: npm run build && npm run test:worker
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { CONTENT_SECURITY_POLICY } from '../src/lib/csp.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const wranglerBin = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url));
const ADMIN_PASSWORD = 'parola-test-locala';

const emails = [];
const mock = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const { pathname } = new URL(req.url ?? '/', 'http://mock');
    const send = (status, data) => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(data === undefined ? '' : JSON.stringify(data));
    };
    if (req.method === 'POST' && pathname === '/emails') {
        emails.push(JSON.parse(body));
        return send(200, { id: 'email_test' });
    }
    if (pathname === '/rest/v1/rezervari') {
        if (req.method === 'POST') return send(201);
        return send(200, [{ data_eveniment: '2027-06-12' }, { data_eveniment: '2027-06-12' }, { data_eveniment: '2027-07-03' }]);
    }
    if (pathname === '/rest/v1/track_plays') {
        const single = (req.headers.accept ?? '').includes('vnd.pgrst.object');
        return send(200, single ? { play_count: 42 } : [{ play_count: 42 }]);
    }
    return send(404, { message: `nesimulat: ${req.method} ${pathname}` });
});
mock.listen(0, '127.0.0.1');
await once(mock, 'listening');
const mockOrigin = `http://127.0.0.1:${mock.address().port}`;

const vars = {
    ADMIN_PASSWORD,
    SUPABASE_URL: mockOrigin,
    SUPABASE_SERVICE_ROLE_KEY: 'service-role-test',
    SUPABASE_ANON_KEY: 'anon-test',
    RESEND_API_KEY: 're_test',
    RESEND_BASE_URL: mockOrigin,
};
const args = [wranglerBin, 'dev', '--ip', '127.0.0.1', '--port', '0'];
for (const [key, value] of Object.entries(vars)) args.push('--var', `${key}:${value}`);
const worker = spawn(process.execPath, args, {
    cwd: root,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: 'true' },
    stdio: ['ignore', 'pipe', 'pipe'],
});
let output = '';
worker.stdout.on('data', (chunk) => { output += chunk; });
worker.stderr.on('data', (chunk) => { output += chunk; });

async function stopWorker() {
    if (worker.exitCode !== null || worker.signalCode !== null) return;
    const exited = once(worker, 'exit');
    if (process.platform === 'win32') {
        // Pe Windows, wrangler lasă procesul workerd orfan dacă nu oprim tot arborele.
        spawn('taskkill', ['/pid', String(worker.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
        worker.kill('SIGTERM');
    }
    await exited;
}

let passed = 0;
async function check(label, fn) {
    await fn();
    passed += 1;
    console.log(`  ✓ ${label}`);
}

try {
    const origin = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`wrangler dev nu a pornit în 90s:\n${output}`)), 90_000);
        worker.once('exit', (code) => { clearTimeout(timer); reject(new Error(`wrangler dev s-a oprit (${code}):\n${output}`)); });
        const onData = () => {
            const address = output.match(/http:\/\/127\.0\.0\.1:(?!0\b)\d+/)?.[0];
            if (address) { clearTimeout(timer); resolve(address); }
        };
        worker.stdout.on('data', onData);
        worker.stderr.on('data', onData);
    });
    const request = (path, init = {}) => fetch(`${origin}${path}`, { redirect: 'manual', signal: AbortSignal.timeout(20_000), ...init });
    const expectRedirect = async (path, status, location, init) => {
        const response = await request(path, init);
        assert.equal(response.status, status, `${path} → status`);
        assert.equal(new URL(response.headers.get('location'), origin).pathname, location, `${path} → Location`);
    };
    const firstFile = async (dir, pattern) => (await readdir(new URL(`../dist/client/${dir}/`, import.meta.url))).find((name) => pattern.test(name));

    console.log(`Worker local: ${origin}`);

    await check('homepage statică: securitate, CSP unic și cache HTML', async () => {
        const response = await request('/');
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('content-security-policy'), CONTENT_SECURITY_POLICY);
        assert.equal(response.headers.get('strict-transport-security'), 'max-age=31536000; includeSubDomains');
        assert.equal(response.headers.get('x-frame-options'), 'SAMEORIGIN');
        assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
        assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin');
        assert.equal(response.headers.get('cache-control'), 'public, max-age=60, must-revalidate');
    });

    await check('cache și CORP pentru assets (_astro, images, js, robots, favicon, manifest)', async () => {
        const astroFile = await firstFile('_astro', /\.(js|webp|woff2)$/);
        const imageFile = await firstFile('images', /^[\w.-]+\.(webp|png|jpg)$/);
        const expectations = [
            [`/_astro/${astroFile}`, 'public, max-age=31536000, immutable', 'cross-origin'],
            [`/images/${imageFile}`, 'public, max-age=31536000', 'cross-origin'],
            ['/js/video-facade.js', 'public, max-age=31536000, stale-while-revalidate=86400', 'same-origin'],
            ['/robots.txt', 'public, max-age=86400', 'same-origin'],
            ['/favicon.ico', 'public, max-age=31536000', 'same-origin'],
            ['/site.webmanifest', 'public, max-age=300', 'same-origin'],
        ];
        for (const [path, cacheControl, corp] of expectations) {
            const response = await request(path);
            assert.equal(response.status, 200, `${path} → status`);
            assert.equal(response.headers.get('cache-control'), cacheControl, `${path} → Cache-Control`);
            assert.equal(response.headers.get('cross-origin-resource-policy'), corp, `${path} → CORP`);
        }
        assert.equal((await request('/.well-known/security.txt')).status, 200);
    });

    await check('redirecturi 301 din _redirects și redirect de slash pe fișiere statice', async () => {
        await expectRedirect('/sitemap.xml', 301, '/sitemap-index.xml');
        await expectRedirect('/index.php', 301, '/');
        await expectRedirect('/index.html', 301, '/');
        await expectRedirect('/video/tineret-show-live-complet-adb9aa9cfly/', 301, '/video/muzica-populara-moment-live-adb9aa9cfly/');
        await expectRedirect('/video/muzica-instrumentala-atmosfera-lsd5n1amifg', 301, '/video/muzica-populara-energie-de-petrecere-lsd5n1amifg/');
        await expectRedirect('/despre', 307, '/despre/');
    });

    await check('redirecturi SSR 301 (pagini vechi păstrate ca redirect)', async () => {
        await expectRedirect('/comunitatea-noastra/', 301, '/comunitate/');
        await expectRedirect('/blog/', 301, '/publicatii/');
        await expectRedirect('/publicatii/pret-formatie-nunta-2026/', 301, '/publicatii/pret-formatie-nunta-2027/');
        await expectRedirect('/upload/token-inexistent/', 301, '/comunitate/');
        await expectRedirect('/comunitatea-noastra', 301, '/comunitatea-noastra/');
    });

    await check('pagina SSR /shorts/ și 404 personalizat', async () => {
        const shorts = await request('/shorts/');
        assert.equal(shorts.status, 200);
        assert.equal(shorts.headers.get('content-security-policy'), CONTENT_SECURITY_POLICY);
        assert.match(await shorts.text(), /<html/i);
        const missing = await request('/pagina-care-nu-exista/');
        assert.equal(missing.status, 404);
        assert.match(missing.headers.get('content-type') ?? '', /text\/html/);
    });

    await check('Server Island TrackPlaysBadge citește Supabase la runtime', async () => {
        const html = await readFile(new URL('../dist/client/muzica-non-stop/index.html', import.meta.url), 'utf8');
        const islandPath = html.match(/href="(\/_server-islands\/TrackPlaysBadge\/\?[^"]+)"/)?.[1]?.replaceAll('&amp;', '&');
        assert.ok(islandPath, 'URL-ul Server Island lipsește din /muzica-non-stop/');
        const response = await request(islandPath);
        assert.equal(response.status, 200);
        assert.match(await response.text(), /play-count-badge[^>]*>42</);
    });

    await check('rezervare: salvare în Supabase și email Resend trimis după răspuns', async () => {
        const response = await request('/api/rezervare/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '198.51.100.7' },
            body: JSON.stringify({ nume: 'Test Migrare', telefon: '0712345678', tip_eveniment: 'Nuntă', data: '2027-06-12', locatie: 'Pitești' }),
        });
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { ok: true });
        for (let attempt = 0; attempt < 50 && emails.length === 0; attempt += 1) await new Promise((resolve) => setTimeout(resolve, 100));
        assert.equal(emails.length, 1, 'emailul de notificare nu a fost trimis');
        assert.match(emails[0].subject, /Test Migrare/);
    });

    await check('API: date rezervate, admin (secret din env), comentarii, upload și live', async () => {
        const dates = await request('/api/date-rezervate/');
        assert.deepEqual(await dates.json(), ['2027-06-12', '2027-07-03']);

        assert.equal((await request('/api/admin-rezervari/')).status, 401);
        const admin = await request('/api/admin-rezervari/', { headers: { Authorization: `Bearer ${ADMIN_PASSWORD}` } });
        assert.equal(admin.status, 200);

        const comments = await request('/api/comentarii/?post_id=abc');
        assert.equal(comments.status, 400);
        assert.equal(comments.headers.get('x-robots-tag'), 'noindex, nofollow');
        assert.equal(comments.headers.get('cache-control'), 'no-store');

        assert.equal((await request('/api/upload-photo/', { method: 'POST' })).status, 410);
        const live = await request('/api/live-status/');
        assert.equal((await live.json()).isLive, false);
        await expectRedirect('/api/consent', 308, '/api/consent/', { method: 'POST' });
    });

    await check('couple-upload: token din couples.json și sanitizare fără DOM', async () => {
        const couples = JSON.parse(await readFile(new URL('../src/data/couples.json', import.meta.url), 'utf8')).couples;
        const form = (fields) => Object.entries(fields).reduce((data, [key, value]) => { data.append(key, value); return data; }, new FormData());
        // Endpoint-ul limitează la o cerere / 30 s per IP, deci folosim IP-uri diferite.
        const invalid = await request('/api/couple-upload/', { method: 'POST', headers: { 'cf-connecting-ip': '198.51.100.21' }, body: form({ token: 'invalid', type: 'story', story: 'x' }) });
        assert.equal(invalid.status, 403);
        const tooShort = await request('/api/couple-upload/', { method: 'POST', headers: { 'cf-connecting-ip': '198.51.100.22' }, body: form({ token: couples[0].uploadToken, type: 'story', story: '<b>scurt</b>' }) });
        assert.equal(tooShort.status, 400);
    });

    console.log(`PASS: ${passed} verificări în workerd.`);
} finally {
    await stopWorker();
    mock.close();
}