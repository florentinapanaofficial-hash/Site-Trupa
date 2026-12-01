# Landing-ul meu - Astro + TailwindCSS

Landing page modern pentru trupa live, construit cu Astro 4 si TailwindCSS 3. Include SEO on-page (meta + OG + Twitter), JSON-LD, sitemap si robots.txt.

## TODO înainte de deploy în producție

- [ ] **Imagine OG**: creează `public/images/og-default-1200x630.jpg` (dimensiune exactă 1200×630px) și actualizează `src/data/siteContent.json` → `seo.ogImage` cu calea `/images/og-default-1200x630.jpg`
- [ ] **GA4**: copiază `.env.example` în `.env` și completează `PUBLIC_GA4_ID=G-XXXXXXXXXX` cu ID-ul real din Google Analytics
- [ ] **`@astrojs/sitemap`**: menține versiunea `3.1.6` — versiunile 3.5+ cer Astro 5 (hook `astro:routes:resolved` inexistent în Astro 4)

## Cerințe

- Node.js 22.23.4+ (recomandat 24 LTS, folosit și în GitHub Actions)

## Instalare

```bash
npm install
```

## Rulare în dezvoltare

```bash
npm run dev
```

Apoi deschide `http://localhost:4321` in browser.

## Build pentru producție

```bash
npm run build         # astro build + minificare JS + dist/client/_headers
npm run preview       # build-ul rulat local în workerd (Cloudflare) pe http://127.0.0.1:4321
npm run test:worker   # smoke test în workerd + wrangler deploy --dry-run
```

## Deploy pe Cloudflare Workers

Site-ul rulează pe Cloudflare Workers (worker `site-trupa`, configurat în `wrangler.jsonc`). Paginile statice sunt servite direct din `dist/client`, cu headerele din `_headers` și redirecturile din `_redirects`; `/api/*`, paginile la cerere (`/shorts/`, `/upload/...`, redirecturile vechi) și Server Island-ul de pe `/muzica-non-stop/` rulează în Worker.

**Flux normal:** push pe `main` → GitHub Actions (`.github/workflows/deploy-cloudflare.yml`): `npm ci` → build → audit SEO → teste → smoke test workerd → `wrangler deploy`. Orice pas eșuat oprește publicarea.

### Configurare inițială (o singură dată, în ordinea de mai jos)

1. **Variabile de build** — secretul GitHub `BUILD_ENV` (Settings → Secrets and variables → Actions), cu conținut de tip `.env`, câte o variabilă pe linie: `PUBLIC_GA4_ID`, `PUBLIC_GTM_ID`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` (articolele din `/publicatii/` și galeria), `PUBLIC_ABOUT_MONTAGE_CLOUDFLARE_UID` (montajul din `/despre/`). Opționale: `PUBLIC_R2_MUSIC_BASE_URL`, `GOOGLE_PLACES_API_KEY`, `GOOGLE_PLACE_ID`, `ASTRO_KEY` (cheie stabilă pentru Server Islands între deploy-uri: `npx astro create-key`). Aceleași linii în `.env` local reproduc build-ul de producție.
2. **Acces Cloudflare pentru GitHub** — secretele `CLOUDFLARE_API_TOKEN` și `CLOUDFLARE_ACCOUNT_ID`. Tokenul se creează din dashboard → My Profile → API Tokens → Create Token → șablonul „Edit Cloudflare Workers”: Account Resources = contul formației, Zone Resources = `florentinapanaofficial.ro`. Valoarea se afișează o singură dată; copiaz-o direct în GitHub.
3. **Primul deploy, cu secretele runtime** — lista secretelor e în `.dev.vars.example`. Scrie valorile din Railway într-un fișier ținut **în afara proiectului** și urcă-le împreună cu prima versiune, ca API-urile să funcționeze din prima secundă:
   ```powershell
   npm run build
   npx wrangler deploy --secrets-file "C:\Users\ASUS\Documents\site-trupa-secrete.env"
   ```
   Șterge apoi fișierul. Dacă o valoare conține `$`, scrie-o `\$`. Ulterior: `npx wrangler secret put NUME` sau dashboard → Workers & Pages → `site-trupa` → Settings → Variables and Secrets; deploy-urile nu șterg secretele.
4. **Comutarea traficului** — deploy-ul atașează ruta `www.florentinapanaofficial.ro/*`, deci `www` este servit imediat de Worker, fără schimbări DNS. Rollback: șterge ruta din Workers & Pages → `site-trupa` → Settings → Domains & Routes; traficul revine la vechea origine cât timp Railway încă rulează.
5. **Reguli în zona `florentinapanaofficial.ro`**:
   - SSL/TLS → Edge Certificates → **Always Use HTTPS**: activ (ruta Worker-ului prinde și cererile HTTP; fără el, `http://www…` trece prin apex înainte de `https://www…`).
   - Rules → Redirect Rules: redirectul `https://florentinapanaofficial.ro/*` → `https://www.florentinapanaofficial.ro/${1}` (301, cu query string) există deja în zonă și nu depinde de Railway; verifică doar că rămâne activ.
   - Opțional, 301 în loc de 307 pentru URL-urile fără slash final: regulă cu expresia `(http.host eq "www.florentinapanaofficial.ro" and not ends_with(http.request.uri.path, "/") and not http.request.uri.path contains "." and not starts_with(http.request.uri.path, "/api/"))`, țintă dinamică `concat(http.request.uri.path, "/")`, 301, cu query string.
6. **Renunțarea la Railway** — după ce `www` și redirectul apex funcționează din Cloudflare, oprește auto-deploy-ul și șterge serviciul Railway; abia apoi fă merge pe `main`. Înregistrările DNS `@` și `www` trebuie să rămână **Proxied**; ținta lor poate deveni `AAAA 100::`.

### Limite de urmărit

- Planul Workers Free permite 100.000 de cereri/zi către Worker și un buget mic de CPU per cerere; fișierele statice nu consumă din această cotă. Dacă Workers Logs arată erori 1102 pe `/shorts/` sau pe API, treci pe Workers Paid.
- Rate limiting-ul din API-uri ține evidența per instanță Worker; pentru o limită globală adaugă o regulă WAF Rate Limiting pe `/api/`.

## Cum editezi continutul (important)

Tot continutul principal se editeaza dintr-un singur fisier:

- `src/data/siteContent.json`

De aici poti schimba rapid:

- titluri, descrieri, CTA-uri
- numar de telefon, email, oras
- link-uri YouTube (`videos` -> `youtubeId`)
- membri (`team`)
- galerie foto (`gallery`)
- intrebari FAQ (`faq`)
- meta SEO de baza (`seo.title`, `seo.description`, `seo.ogImage`)

## Cum adaugi poze reale

1. Pune imaginile in `public/images`.
2. In `src/data/siteContent.json`, completeaza campurile `image`:
	 - exemplu membru: `image: '/images/membri/florentina.jpg'`
	 - exemplu galerie: `image: '/images/galerie/live-01.jpg'`
3. Daca lasi `image: ''`, site-ul afiseaza automat placeholder.

## Cum schimbi videoclipurile YouTube

In `src/data/siteContent.json`, sectiunea `videos`:

```ts
videos: [
	{ title: 'Live moment 1', youtubeId: 'ID_VIDEO_1' }
]
```

Inlocuiesti `youtubeId` cu ID-ul real din URL-ul YouTube.

## SEO, sitemap si robots.txt

- SEO on-page este configurat in `src/layouts/BaseLayout.astro`.
- Structured data (JSON-LD de tip `MusicGroup`) este in `src/pages/index.astro`.
- Sitemap-ul este generat automat de `@astrojs/sitemap`, pe baza valorii `site` din `astro.config.mjs`.
- `robots.txt` este in `public/robots.txt`.

## Administrare cu panou /admin (fara cod)

Site-ul are acum panou de administrare la adresa:

- `/admin` (local: `http://localhost:4321/admin`)

Ce poti edita din panou:

- Brand, SEO, Contact
- Hero (titlu, butoane, descriere)
- Servicii
- Repertoriu
- Echipă (solisti, instrumentisti, colaboratori)

### Cum intri in admin cand site-ul e public

Panoul este configurat cu Netlify Identity + Git Gateway.

1. Publici site-ul pe Netlify.
2. In Netlify: Site configuration -> Identity -> Enable Identity.
3. Tot acolo activezi Git Gateway.
4. Din Identity -> Invite users, trimiti invitatie pe emailul tau.
5. Setezi parola din emailul de invitatie.
6. Intri pe `https://domeniul-tau.ro/admin`, te loghezi si editezi continutul.

Raspuns la intrebarea despre parola:

- Da, iti creezi propria parola cand accepti invitatia in Netlify Identity.
- Nu este nevoie de cod pentru asta.

## Formulare de contact (fara mail client)

Formularele din site sunt configurate acum cu Netlify Forms (fara backend custom), deci nu mai depind de `mailto:`.

Unde vezi cererile:

- Netlify dashboard -> Forms -> Submissions

Protectie anti-spam inclusa:

- honeypot field (`bot-field`) pe fiecare formular

## API comentarii (SSR + MySQL)

Ruta API este disponibila la:

- `POST /api/comentarii`

### 1. Variabile de mediu

1. Creeaza fisierul `.env` in radacina proiectului (poti porni de la `.env.example`).
2. Completeaza variabilele:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASS=parola_ta
DB_NAME=landing_ul_meu
```

### 2. Structura tabelului MySQL

```sql
CREATE TABLE IF NOT EXISTS comentarii (
	id INT UNSIGNED NOT NULL AUTO_INCREMENT,
	id_video VARCHAR(64) NOT NULL,
	nume VARCHAR(120) NOT NULL,
	comentariu TEXT NOT NULL,
	created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
	PRIMARY KEY (id),
	INDEX idx_comentarii_video (id_video)
);
```

### 3. Payload acceptat

```json
{
	"id_video": "abc123",
	"nume": "Florin",
	"comentariu": "Super interpretare!"
}
```

Validare implementata:

- `comentariu` trebuie sa aiba intre 3 si 500 de caractere
- `id_video`, `nume` si `comentariu` sunt obligatorii

### 4. Test rapid

```bash
curl -X POST http://localhost:4321/api/comentarii \
	-H "Content-Type: application/json" \
	-d '{"id_video":"abc123","nume":"Florin","comentariu":"Super interpretare!"}'
```

## Checklist setup MySQL în cPanel

- Creează o bază de date nouă din cPanel -> MySQL Databases.
- Creează un utilizator MySQL dedicat aplicației.
- Asociază utilizatorul la baza de date și acordă privilegii `ALL PRIVILEGES`.
- Rulează scriptul din `schema.sql` în phpMyAdmin (tab-ul SQL).
- Rulează apoi scriptul din `seed.sql` pentru a popula tabela `posts` cu videoclipurile existente.
- Seed-ul folosește ID-uri fixe (1..5), iar `comments.post_id` trebuie să folosească aceste ID-uri.
- Completează fișierul `.env` cu valorile reale: `DB_HOST`, `DB_USER`, `DB_PASS`, `DB_NAME`, `DB_PORT`.
- Verifică local cu `npm run dev` și un request `POST /api/comentarii`.

### Import în phpMyAdmin la Hosterion

1. Intră în contul Hosterion -> cPanel -> phpMyAdmin.
2. Selectează baza de date creată pentru proiect.
3. Mergi la tab-ul `Import` și încarcă mai întâi `schema.sql`.
4. Repetă importul pentru `seed.sql`.
5. Verifică în tabelul `posts` că există înregistrările cu ID 1-5.

## Mentenanță Bază de Date

- Fișierul `verify.sql` verifică integritatea relației dintre `comments.post_id` și `posts.id`.
- Include și raportul cu numărul de comentarii pentru fiecare postare.

### Cum rulezi verify.sql în phpMyAdmin (Hosterion)

1. Intră în cPanel Hosterion -> phpMyAdmin.
2. Selectează baza de date a proiectului.
3. Deschide tab-ul `Import` și încarcă fișierul `verify.sql`.
4. Verifică rezultatele celor 3 interogări (orfane, total pe postare, rezumat valid/orfan).

## Inainte de publicare

- actualizeaza domeniul real in `astro.config.mjs` (`site`)
- actualizeaza URL-ul de sitemap din `public/robots.txt`
- completeaza datele reale in `src/data/siteContent.json`

