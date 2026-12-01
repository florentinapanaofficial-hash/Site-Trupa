import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import sitemap from '@astrojs/sitemap';

const siteUrl = process.env.SITE_URL || 'https://www.florentinapanaofficial.ro';

export default defineConfig({
  site: siteUrl,
  devToolbar: { enabled: false },
  security: {
    checkOrigin: false,
  },
  output: 'static',
  // Site-ul nu folosește Astro.session; fără asta adaptorul Cloudflare ar cere un KV `SESSION`.
  session: false,
  trailingSlash: 'always',
  compressHTML: true,
  // Dezactivăm prefetch-ul global, deoarece site-ul este static și JS-ul de navigare
  // adăuga lanțuri critice inutile la pagina de pornire. Prefetch-ul poate fi reactivat
  // doar pentru secțiuni cu trafic explicit și fără impact pe LCP.
  prefetch: false,
  build: {
    inlineStylesheets: 'always',
  },
  vite: {
    build: {
      cssMinify: 'lightningcss',
      // Mediile de build (client, prerender Node, Worker) trebuie să producă CSS identic:
      // Astro deduplică stilurile inline după conținut, iar un target diferit în Worker
      // ar dubla CSS-ul global în fiecare pagină.
      cssTarget: 'esnext',
      minify: 'esbuild',
    },
  },
  adapter: cloudflare({
    // Imaginile se optimizează cu sharp la build, ca înainte; runtime-ul Worker le servește ca atare.
    imageService: 'compile',
    // Paginile statice folosesc la build API-uri Node (sharp, fs în galerie-foto.astro).
    prerenderEnvironment: 'node',
  }),
  integrations: [
    sitemap({
      customPages: [
        `${siteUrl}/comunitate/`,
        `${siteUrl}/momente-cu-mirii/`,
        `${siteUrl}/membri/`,
        `${siteUrl}/aparitii-tv/`,
        `${siteUrl}/shorts/`,
        `${siteUrl}/vlog/`,
        `${siteUrl}/cauti-formatie-nunta/`,
        `${siteUrl}/formatie-nunta/curtea-de-arges/`,
        `${siteUrl}/formatie-nunta/ramnicu-valcea/`,
        `${siteUrl}/formatie-nunta/valcea/`,
      ],
      filter: (page) => {
        // Exclude pagina de redirect /comunitatea-noastra/ (301 → /comunitate/)
        const url = new URL(page);
        if (url.pathname === '/comunitatea-noastra/') return false;
        // Exclude zonele blocate în robots.txt (/admin/ e și noindex): un URL trimis
        // în sitemap, dar blocat la crawl, apare ca eroare în Google Search Console.
        if (/^\/(admin|api|upload)\//.test(url.pathname)) return false;
        // Exclude pagina de eroare 404 (noindex, servită doar pe rute inexistente)
        if (url.pathname === '/404/') return false;
        // Exclude pagina eliminata /colaboratori/tambal/ (redirect + noindex)
        if (url.pathname === '/colaboratori/tambal/') return false;
        // Exclude /live-preview/ — pagină de campanie (teaser 60s), nu trebuie indexată
        if (url.pathname === '/live-preview/') return false;
        // Exclude doar pagina-index /revista/, nu articolele individuale
        if (url.pathname === '/revista/') return false;
        // Exclude /mini-tv/ — redirect 301 → /live/ (pagina a fost integrată)
        if (url.pathname === '/mini-tv/') return false;
        // Exclude /blog/ — redirect 301 → /publicatii/ (Ahrefs: 3XX redirect in sitemap)
        if (url.pathname === '/blog/') return false;
        // Exclude vechiul URL Early Booking, redirectat 301 către versiunea 2027.
        if (url.pathname === '/publicatii/pret-formatie-nunta-2026/') return false;
        // Exclude /youtube-redirect/ — pagină intermediară noindex, fără linkuri interne (Ahrefs: canonical fără linkuri)
        if (url.pathname === '/youtube-redirect/') return false;
        // Păstrează doar versiunea cu trailing slash
        return page.endsWith('/');
      },
    }),
  ],
});

