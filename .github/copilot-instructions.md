# Copilot Instructions — Site Formația Florentina Pană

> Citește acest fișier înainte de orice modificare. Conține arhitectura completă, regulile critice și istoricul proiectului.

---

## Stack Tehnologic

- **Framework:** Astro 7 (`output: 'static'` + rute la cerere) + `@astrojs/cloudflare` (Workers)
- **Styling:** TailwindCSS 3 + PostCSS
- **Runtime:** Cloudflare Workers — fișierele statice din `dist/client` (headere din `_headers`), SSR/API prin Worker (`src/middleware.ts`)
- **Deploy:** Cloudflare Workers (`wrangler.jsonc`, worker `site-trupa`, rută `www.florentinapanaofficial.ro/*`) prin GitHub Actions la push pe `main`
- **Build:** `npm run build` = `astro build && node scripts/compress.mjs && node scripts/cloudflare-headers.mjs`

---

## Protocol Periodic de Mentenanță SEO la Start de Sesiune

> Se execută automat, fără să fie nevoie ca Claudiu să ceară explicit.

1. **Verificare automată la deschiderea sesiunii:** la fiecare sesiune nouă, în paralel cu citirea `cheia-ferrari/3-Jurnal-Actiuni.md` și `cheia-ferrari/2-Tracker-SEO.md`, verifică data ultimei intrări de audit/verificare SEO din jurnal. Dacă au trecut peste 14 zile de la ultimul audit SEO complet, avertizează scurt în primul mesaj al sesiunii: *„Au trecut peste 14 zile de la ultimul audit SEO complet. Recomand o scanare rapidă.”*
2. **Trigger la modificarea fișierelor:** de fiecare dată când într-o sesiune se creează sau se editează fișiere din `src/pages/`, componente de layout (`BaseLayout.astro`, `Header.astro`, `Footer.astro`) sau `src/data/siteContent.json` / `src/data/seo-content.json`:
   - verifică automat că `title` (50–58 caractere) și `meta description` (130–150 caractere) respectă limitele de mai jos, la pagina/cheia afectată;
   - verifică că schema JSON-LD aferentă paginii respective (dacă există) e completă și sincronizată cu datele noi (ex: dacă se schimbă un titlu de pagină, verifică dacă apare și în `name`/`description` din schema proprie);
   - verifică existența atributului `alt` pentru orice imagine `<img>` nouă sau modificată.
3. **Încheierea sesiunii:** înainte de commit, actualizează `cheia-ferrari/2-Tracker-SEO.md` cu rândurile relevante pentru sesiunea curentă și adaugă rezumatul în `cheia-ferrari/3-Jurnal-Actiuni.md`, respectând formatul standard deja folosit în jurnal (titlu `## 📝 [dată] — [titlu scurt]`, obiectiv, modificări, validări).

---

## Reguli Critice — OBLIGATORIU DE RESPECTAT

### 🔴 0. Protocol SEO automat la fiecare sesiune
- În paralel cu citirea jurnalului, rulează `npm run seo:audit` înainte de prima modificare, dacă există deja `dist/client`.
- O dată pe săptămână rulează `npm run seo:weekly`: build complet, audit SEO local, verificare linkuri externe și teste.
- Dacă auditul raportează FAIL, rezolvă problemele SEO înainte de a închide sesiunea; nu ignora rezultatul și nu modifica auditul pentru a ascunde o problemă reală.
- După orice modificare care poate afecta pagini, conținut, imagini, linkuri, layout sau metadata, rulează din nou `npm run seo:check`.
- La final, notează în `cheia-ferrari/3-Jurnal-Actiuni.md` rezultatul auditului (`pagini verificate`, `FAIL`, `WARN`) împreună cu fișierele modificate.
- Auditul este local și verifică output-ul din `dist/client`: title, description, canonical, H1, OpenGraph, Twitter Cards, alt text, trailing slash și sitemap (fără URL-uri blocate în `robots.txt`, `noindex` sau redirect — GSC le raportează ca erori).

### 🔴 1. Trailing Slash pe toate linkurile interne
- Site-ul are `trailingSlash: 'always'` în `astro.config.mjs`
- **TOATE** linkurile interne `href` TREBUIE să se termine cu `/`
- ❌ Greșit: `href="/despre"` → redirect 301 → scade scorul SEO
- ✅ Corect: `href="/despre/"` → acces direct
- Excepții: linkuri externe (`https://...`), `tel:`, `mailto:`, `#ancora`
- `Header.astro` are funcția `normalizeNavHref()` care adaugă automat trailing slash — NU o elimina

### 🔴 2. Pagina Comunitate — Redirect Activ
- URL canonical: `/comunitate/` (fișier: `src/pages/comunitate/index.astro`)
- `/comunitatea-noastra/` este DOAR redirect 301 → `/comunitate/`
- **NU adăuga linkuri interne către `/comunitatea-noastra/`**
- Cheia în `seo-content.json` este `comunitate`
- `astro.config.mjs` are filtru sitemap care exclude `/comunitatea-noastra/` — NU îl elimina

### 🔴 3. Când adaugi pagini sau linkuri noi
- Verifică mereu trailing slash pe orice `href="/ruta-noua/"`
- Adaugă în `Header.astro`, `Footer.astro`, `BaseLayout.astro` dacă e pagină de navigare
- Adaugă în `siteContent.json` dacă e element de navigare: `navigation` (bara desktop) sau `navGroups` (acordeon mobil + module desktop)
- Adaugă în `astro.config.mjs` → `customPages` dacă e pagină prerendered nedescoperită de sitemap

### 🔴 4. Când muți/redenumești o pagină
- Vechiul fișier `.astro` se PĂSTREAZĂ ca redirect 301 (nu se șterge)
- Adaugă filtrul de excludere din sitemap în `astro.config.mjs`
- Actualizează TOATE linkurile interne (Header, Footer, BaseLayout, componente, pagini, JSON-uri)
- Actualizează cheia din `seo-content.json`
- Actualizează breadcrumb mapping din `BaseLayout.astro`

### 🔴 5. Imagini — Workflow obligatoriu
- Pune imaginile brute în `_raw_images/` → rulează `node scripts/optimize-images.js`
- Scriptul convertește automat în WebP (calitate 80%), redimensionează la max 1920px, șterge originalele
- Imaginile din `src/assets/` se folosesc cu `<Image>` Astro
- Imaginile statice (logo, OG, SVG) rămân în `public/images/`
- **NU adăuga imagini brute direct în `src/assets/`**

### 🟡 6. Verificare înainte de deploy
- `npx astro build` — ZERO erori obligatoriu
- `npm run test:worker` — după build: smoke test în workerd (headere, redirecturi, SSR, API) + `wrangler deploy --dry-run`
- `npm run seo:weekly` — revizie săptămânală obligatorie: `0 FAIL | 0 WARN`, linkuri valide și teste trecute
- Warnings `Astro.request.headers` pe pagini prerendered sunt normale
- Caută linkuri fără trailing slash:
  ```powershell
  Get-ChildItem -Path src -Recurse -Include *.astro | Select-String 'href="\/[^"]*[^\/]"' | Where-Object { $_.Line -notmatch 'http|tel:|mailto:|#' }
  ```

### 🟡 7. Regula de aur JavaScript (Layout Thrashing)
- După orice modificare DOM (clase, stiluri, atribute) **NU citi imediat** proprietăți geometrice (`offsetWidth/Height`, `getBoundingClientRect`, `getComputedStyle`)
- Fie READ-urile se fac ÎNAINTE de WRITE-uri, fie se izolează într-un `requestAnimationFrame` separat

### 🟡 8. Adăugare foto în galerii — Newest First
- Când adaugi foto noi la orice galerie, **prepend** (la ÎNCEPUTUL array-ului), nu append
- Se aplică la: `src/pages/galerie-foto.astro` → `photos[]` și `src/data/siteContent.json` → `galpisFoto[]`

---

## Structura Fișierelor Cheie

```
src/data/
├── seo-content.json      ← Hub centralizat SEO (titluri, descrieri, h1, schema.org)
├── siteContent.json      ← Date principale: brand, contact, navigație (`navigation`, `navPrimary`, `navGroups`), servicii, membri
├── couples.json          ← Testimoniale și date cupluri
├── blogPosts.json        ← Articole blog/vlog
└── communityPosts.json   ← Postări comunitate

src/layouts/
└── BaseLayout.astro      ← Layout master (<head>, canonical, OG, GA4, JSON-LD, breadcrumbs, meniu lateral)

src/components/
├── Header.astro          ← Navigație principală + normalizeNavHref()
├── Footer.astro          ← Footer + ZoneAcoperite
├── ZoneAcoperite.astro   ← „Pânza de Păianjen" — linkuri automate pagini locale
├── CookieBanner.astro    ← Banner GDPR (NU elimina)
└── ConsentWhatsApp.astro ← Consimțământ WhatsApp GDPR (NU elimina)

src/lib/
├── cors.ts               ← Utilități CORS pentru API (NU dezactiva)
├── db.js                 ← Conexiune bază de date
└── sanitize-url.ts       ← Sanitizare URL-uri (securitate — NU modifica fără motiv)

scripts/
├── compress.mjs          ← Minificare JS post-build (compresia o face Cloudflare la edge)
├── cloudflare-headers.mjs ← Generează dist/client/_headers (securitate, CSP, cache)
├── worker.check.mjs      ← Smoke test în workerd (npm run test:worker)
├── optimize-images.js    ← Conversie WebP via sharp
├── check-links.mjs       ← Validare linkuri
├── qa-check.mjs          ← QA: alt text, linkuri, SEO
└── programmatic-seo/
    ├── locations.json    ← Date per oraș (slug, keyword, coords, texte)
    ├── content-blocks.json ← Variante text anti-duplicat
    ├── template.astro    ← Șablon pagini locale
    └── generate-pages.js ← Generator pagini (rulare: node scripts/programmatic-seo/generate-pages.js)

seo-agent/
├── seo-data.json         ← Export Google Search Console
├── seo-analyzer.js       ← Oportunități SEO (CTR slab + Striking Distance) — rulare: node seo-agent/seo-analyzer.js
├── keyword-harvester.js  ← Extrage sugestii Google Autocomplete — rulare: node seo-agent/keyword-harvester.js "seed"
└── harvested-keywords.json ← Output (auto-generat, NU edita manual)
```

---

## SEO — Unde se definește (CRITIC)

### Pagini cu SEO din `src/data/seo-content.json`:
| Rută | Cheia JSON |
|------|-----------|
| `/` | `acasa.meta` |
| `/contact/` | `contact.meta` |
| `/despre/` | `despre.meta` |
| `/comunitate/` | `comunitate.meta` |

### Pagini cu SEO hardcodat în `.astro`:
`/galerie-video/`, `/galerie-foto/`, `/aparitii-tv/`, `/membri/`, `/momente-cu-mirii/`, `/vlog/`, `/live/`, pagini legale

> **Regulă:** Verifică ÎNTÂI dacă pagina citește din `seo-content.json` sau are title/description hardcodat înainte de a edita SEO.

### Limite SEO:
- Title: **max 60 caractere**, trebuie să conțină cuvântul cheie principal
- Description: **max 155 caractere**, trebuie să includă un Call to Action

### Date Structurate și Măsurarea Rezultatelor
- JSON-LD trebuie să descrie fidel serviciile, ofertele și informațiile vizibile pe pagină. Nu inventa prețuri, ratinguri, disponibilitate sau alte date; nu promite afișarea de rich results.
- Pentru servicii rezervate în funcție de data evenimentului, nu declara `Offer.availability` ca `InStock` generic dacă disponibilitatea nu este confirmată pentru datele respective. Omite proprietatea când starea nu poate fi verificată; folosește date exacte doar dacă există o sursă actualizată.
- `VideoObject.uploadDate` este data reală de publicare a clipului (de pe YouTube), ISO 8601 cu oră și fus orar. În `siteContent.videos` fiecare `youtubeId` apare o singură dată; regulile sunt verificate de `scripts/site-videos.test.cjs`. Evenimentele private (nunți) nu primesc `offers`.
- Thumbnail YouTube: `maxresdefault.jpg` există doar la clipurile încărcate la cel puțin 720p; altfel YouTube răspunde 404 cu un placeholder gri. La un clip nou, verifică cu `curl`. Dacă dă 404, adaugă în `siteContent.videos` `"thumbnailUrl": "https://img.youtube.com/vi/<id>/hqdefault.jpg"`. Paginile citesc thumbnail-ul prin `videoThumbnailUrl()` din `src/lib/video-thumbnail.ts`.
- Apariții TV: fiecare clip din `tvAppearances` are o intrare în `siteContent.videos` (categoria `aparitii-tv`), de unde `/aparitii-tv/` ia titlul, descrierea, data și thumbnail-ul. Numele postului TV, al emisiunii sau anul se trec doar dacă sunt confirmate de Claudiu.
- Replay-uri live (`src/data/liveReplays.json`): `startDate`, `uploadDate` și `durationSeconds` vin de pe YouTube (`startTimestamp`, `datePublished`, `lengthSeconds`). Data se afișează în ora României. Locul (`location`) se completează doar dacă e confirmat.
- Articolele distribuite pe Facebook primesc în `blogPosts.json` un `ogImage` de 1200×630 (JPEG în `public/images/og-*.jpg`), mai ales când coperta e verticală. `og:title` este titlul articolului (prop `ogTitle` în `BaseLayout`), nu `<title>` scurtat. După publicare, linkul se reîmprospătează în Facebook Sharing Debugger.
- `npm run seo:check` și `npm run seo:audit` validează output-ul tehnic local, nu poziții, trafic, CTR sau conversii. Nu raporta o îmbunătățire de ranking fără date comparative din Google Search Console.
- Când evaluezi impactul SEO după publicare, notează intervalul și interogările/paginile comparate; revino la GSC după 2–4 săptămâni și separă rezultatele observate de ipoteze și oportunități.
- În jurnal, consemnează limitele metadata, rezultatul exact al auditului, măsurătorile GSC disponibile și ce rămâne de verificat după publicare. Oportunitățile afișate de `seo-analyzer.js` sunt recomandări, nu rezultate deja obținute.

---

## CSS

- Un singur bundle global: `globals.css` (~2500+ linii)
- În build apare ca `aparitii-tv.*.css` — e normal (ordine alfabetică)
- Stiluri responsive = override-uri, nu duplicări
- Orice pagină nouă primește automat layout vertical pe mobil

---

## Programmatic SEO — Landing Pages Locale

- Pagini generate: `src/pages/formatie-nunta/` (pitesti, bucuresti, curtea-de-arges etc.)
- **NU edita manual** fișierele din `src/pages/formatie-nunta/`
- Cum adaugi un oraș nou: adaugă obiect în `locations.json` → `node scripts/programmatic-seo/generate-pages.js` → `npm run build`
- `ZoneAcoperite.astro` adaugă automat linkuri interne în Footer și Contact pentru toate orașele

---

## Securitate & API

- Formularul de contact are honeypot anti-bot (`bot-field`) — **NU elimina**
- Endpoint-urile din `src/pages/api/` folosesc `cors.ts` — **NU dezactiva CORS**
- URL-urile din datele utilizatorului se sanitizează prin `sanitize-url.ts`

---

## Cloudflare Workers (`wrangler.jsonc`)

- Fișierele statice nu trec prin Worker: headerele lor vin din `dist/client/_headers`, generat de `scripts/cloudflare-headers.mjs` cu CSP-ul din `src/lib/csp.mjs`. Nu edita `_headers` în `dist/`; linia CSP trebuie să rămână sub 2000 de caractere.
- Redirecturile statice (`/index.html`, `/index.php`, `/sitemap.xml` și paginile `/video/` eliminate, cu și fără slash final) sunt în `public/_redirects`; paginile vechi rămân redirecturi SSR 301 în `src/pages/`.
- Cache-Control: `/_astro/*` = 1 an immutable, `/images/` = 1 an, `/videos/` = 7 zile, HTML = 60 s, `robots.txt`/sitemap = 1 zi.
- Media mari (video peste limita de 25 MiB a fișierelor statice, montaje, MP3) stau în R2, în bucket-ul `audio-site`, servit la `https://media.florentinapanaofficial.ro/` (deja permis în CSP).
  - Video-ul se reencodează întâi cu `ffmpeg` (H.264, `-movflags +faststart`).
  - Se urcă sub o cheie nouă, fără să suprascrii obiecte existente: `npx wrangler r2 object put "audio-site/<cheie>" --file <fișier> --content-type video/mp4 --cache-control "public, max-age=604800" --remote`.
  - În pagini, video-ul are `preload="none"`.
- Codul de runtime (API, SSR, middleware) rulează în workerd: fără `fs`, `sharp` sau DOM; secretele se citesc din `process.env` (`nodejs_compat`), iar lucrul după răspuns se înregistrează cu `locals.cfContext.waitUntil`.
- Secretele runtime se setează în Worker (`wrangler secret put` / `--secrets-file`), nu în Git. Variabilele de build stau în secretul GitHub `BUILD_ENV`.
- NU elimina din `astro.config.mjs`: `session: false` (fără KV), `prerenderEnvironment: 'node'` (sharp/fs la build), `imageService: 'compile'`, `vite.build.cssTarget: 'esnext'` (altfel CSS-ul global se dublează în fiecare pagină).
- Domeniu: apex → www și HTTP → HTTPS se fac prin regulile zonei Cloudflare (README → Deploy pe Cloudflare).

---

## Jurnal AI și sesiuni anterioare

- Jurnalul oficial și unic este `cheia-ferrari/3-Jurnal-Actiuni.md`.
- Se citește înainte de orice modificare.
- La finalul fiecărei sesiuni se consemnează obiectivul, fișierele modificate, validările, greșelile/riscurile și pașii următori.
- Nu se creează un fișier separat `AI_JOURNAL.md`.

### Probleme Rezolvate

| Data | Problemă | Fix |
|------|----------|-----|
| Apr 2026 | ~70 linkuri fără trailing slash → 34 erori SE Ranking | Adăugat `normalizeNavHref()` în Header + corectat 22 fișiere |
| Apr 2026 | `/comunitatea-noastra/` → swap cu `/comunitate/` | Redirect 301 + actualizat 14 fișiere + sitemap |
| Apr 2026 | Swipe popup galerie declanșa navigarea globală pe mobil | `stopPropagation()` pe touch events în `membri.astro` |
| Apr 2026 | Forced reflow 17ms (layout thrashing) în `Header.astro` | Inversat ordinea READ/WRITE + `requestAnimationFrame` |
| Apr 2026 | Contrast insuficient WCAG AA în `Footer.astro` | `text-white/40` → `text-white/70`, linkuri `text-white/60` → `text-white/80` |
| Apr 2026 | 5 anchor links rupte (`/#membri`, `/#contact`) | Înlocuit cu `/membri/`, `/contact/` în saxofon.astro, tambal.astro, blog/[slug].astro |
| Dec 2026 | Migrare Railway → Cloudflare Workers: CSS global inlinat de două ori (target CSS diferit între Worker și prerender) | `vite.build.cssTarget: 'esnext'` în `astro.config.mjs` |
| Dec 2026 | GSC: `/admin/` în sitemap, deși era blocat în `robots.txt` | Filtru sitemap pentru zonele din `robots.txt`; `seo-audit.mjs` verifică sitemap-ul |
| Dec 2026 | GSC Video: `uploadDate` fără oră și fus orar, date diferite de YouTube, 4 clipuri dublate | Date reale de pe YouTube în ISO cu fus orar, dubluri eliminate cu 301 în `_redirects`, `site-videos.test.cjs` |
| Dec 2026 | Thumbnail `maxresdefault` 404 la 4 clipuri SD (`og:image`, VideoObject, facade); apariții TV cu canale inventate; replay-uri live cu date și durate inventate | `thumbnailUrl` cu `hqdefault` și `videoThumbnailUrl()`; `tvAppearances` cu clipurile reale din `siteContent.videos`; `liveReplays.json` cu date reale de pe YouTube |

---

## Comenzi Utile

```bash
npm run build                                    # Build complet (astro + minificare JS + _headers)
npm run preview                                  # Build-ul local în workerd (wrangler dev) pe :4321
npm run test:worker                              # Smoke test workerd + wrangler deploy --dry-run
npm run deploy                                   # Build + wrangler deploy (în mod normal deploy-ul îl face GitHub Actions)
node seo-agent/seo-analyzer.js                  # Oportunități SEO din GSC
node seo-agent/keyword-harvester.js "keyword"   # Recoltare keywords Google Autocomplete
node scripts/optimize-images.js                 # Conversie imagini brute → WebP
node scripts/programmatic-seo/generate-pages.js # Regenerare pagini locale
node scripts/check-links.mjs                    # Validare linkuri
node scripts/qa-check.mjs                       # QA complet
npm run seo:submit:sitemap:dry                  # Preview submit GSC sitemap (fără request)
npm run seo:submit:sitemap                      # Submit doar după deploy, când sitemap-ul public răspunde 200
```
