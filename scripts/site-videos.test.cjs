// Datele din siteContent.videos alimentează VideoObject în /galerie-video/, /video/* și /aparitii-tv/.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const siteContent = require('../src/data/siteContent.json');

const ISO_WITH_TIMEZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
// Identic cu slugify din src/pages/video/[slug].astro.
const slugify = (value) => value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
const videoPaths = new Set(siteContent.videos.map((video) => `/video/${slugify(video.title)}-${video.youtubeId.toLowerCase()}/`));

describe('siteContent.videos (VideoObject)', () => {
    test('fiecare clip YouTube are o singură pagină /video/', () => {
        const ids = siteContent.videos.map((video) => video.youtubeId);
        expect(new Set(ids).size).toBe(ids.length);
    });

    test('uploadDate este data reală de publicare, cu oră și fus orar', () => {
        for (const video of siteContent.videos) {
            expect(video.uploadDate).toMatch(ISO_WITH_TIMEZONE);
            expect(Number.isFinite(Date.parse(video.uploadDate))).toBe(true);
        }
    });

    test('fiecare apariție TV are clipul, deci și data, în galeria video', () => {
        const ids = new Set(siteContent.videos.map((video) => video.youtubeId));
        for (const item of siteContent.tvAppearances) {
            expect(ids.has(item.videoUrl.match(/(?:v=|youtu\.be\/)([^&?/]+)/)?.[1])).toBe(true);
        }
    });

    test('redirecturile /video/ duc spre pagini existente și nu ascund pagini generate', () => {
        const rules = readFileSync(join(__dirname, '../public/_redirects'), 'utf8')
            .split('\n')
            .map((line) => line.trim().split(/\s+/))
            .filter(([from]) => from.startsWith('/video/'));
        expect(rules.length).toBeGreaterThan(0);
        for (const [from, to, status] of rules) {
            expect(status).toBe('301');
            expect(videoPaths.has(to)).toBe(true);
            expect(videoPaths.has(from.endsWith('/') ? from : `${from}/`)).toBe(false);
        }
    });
});