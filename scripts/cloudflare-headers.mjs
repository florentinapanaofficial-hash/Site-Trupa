/**
 * Post-build: generează dist/client/_headers pentru Cloudflare Workers Static Assets.
 *
 * Fișierele statice sunt servite direct de Cloudflare, fără să treacă prin Worker
 * (src/middleware.ts), deci headerele de securitate și Cache-Control se declară aici.
 * CSP-ul vine din aceeași sursă ca middleware-ul (src/lib/csp.mjs).
 *
 * Cloudflare aplică toate regulile potrivite, în ordinea din fișier, și concatenează
 * cu virgulă valorile repetate. De aceea regulile specifice detașează întâi valoarea
 * moștenită (`! Header`), iar ultima regulă potrivită câștigă.
 */
import { writeFile } from 'node:fs/promises';
import { CONTENT_SECURITY_POLICY } from '../src/lib/csp.mjs';

const OUTPUT = new URL('../dist/client/_headers', import.meta.url);
// Limitele Cloudflare: liniile mai lungi și regulile în plus sunt ignorate fără eroare.
const MAX_LINE_LENGTH = 2000;
const MAX_RULES = 100;

const SECURITY_HEADERS = {
    'X-Frame-Options': 'SAMEORIGIN',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'Content-Security-Policy': CONTENT_SECURITY_POLICY,
};

// Paginile HTML (/, /despre/ ...) nu au extensie, deci primesc regula generală `/*`.
const HTML_CACHE = 'public, max-age=60, must-revalidate';
const YEAR = 'public, max-age=31536000';
const DAY = 'public, max-age=86400';
const DEFAULT_FILE_CACHE = 'public, max-age=300';

// De la precedența cea mai mică la cea mai mare.
const CACHE_RULES = [
    ...['jpg', 'jpeg', 'png', 'gif', 'avif', 'mp4', 'webm', 'mp3', 'txt', 'xml', 'json', 'pdf', 'woff', 'woff2', 'webmanifest']
        .map((extension) => [`/*.${extension}`, DEFAULT_FILE_CACHE]),
    ['/sitemap*', DAY],
    ['/robots.txt', DAY],
    ['/*.css', DAY],
    ['/*.js', DAY],
    ['/js/*', `${YEAR}, stale-while-revalidate=86400`],
    ['/fonts/*', YEAR],
    ['/*.svg', YEAR],
    ['/*.ico', YEAR],
    ['/*.webp', YEAR],
    ['/videos/*', 'public, max-age=604800, stale-while-revalidate=86400'],
    ['/images/*', YEAR],
    ['/_astro/*', `${YEAR}, immutable`],
];

// Imagini OG (Facebook etc.), fonturi și assets trebuie să fie accesibile cross-origin.
const CROSS_ORIGIN_PATHS = new Set(['/images/*', '/fonts/*', '/_astro/*']);

function buildHeadersFile() {
    const rules = [
        ['/*', [...Object.entries(SECURITY_HEADERS).map(([name, value]) => `${name}: ${value}`), `Cache-Control: ${HTML_CACHE}`]],
        ...CACHE_RULES.map(([path, cacheControl]) => [path, [
            '! Cache-Control',
            `Cache-Control: ${cacheControl}`,
            ...(CROSS_ORIGIN_PATHS.has(path)
                ? ['! Cross-Origin-Resource-Policy', 'Cross-Origin-Resource-Policy: cross-origin']
                : []),
        ]]),
    ];

    if (rules.length > MAX_RULES) {
        throw new Error(`_headers are ${rules.length} reguli; Cloudflare acceptă maximum ${MAX_RULES}.`);
    }

    const lines = rules.flatMap(([path, headers]) => [path, ...headers.map((header) => `  ${header}`)]);
    const tooLong = lines.find((line) => line.length > MAX_LINE_LENGTH);
    if (tooLong) {
        throw new Error(`Linie _headers de ${tooLong.length} caractere (maximum ${MAX_LINE_LENGTH}): ${tooLong.slice(0, 80)}...`);
    }

    return `${lines.join('\n')}\n`;
}

await writeFile(OUTPUT, buildHeadersFile());
console.log('✓ dist/client/_headers generat pentru Cloudflare Workers Static Assets');