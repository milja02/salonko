# Salonko

[![CI/CD](https://github.com/milja02/RIRIS-projekt/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/milja02/RIRIS-projekt/actions/workflows/ci-cd.yml)

Salonko je spletna aplikacija za rezervacijo terminov v frizerskem salonu. Stranke termine rezervirajo, prekličejo in prestavijo prek spleta kadar koli, sistem pa izračuna proste začetne ure iz delovnega časa posameznega frizerja, storitev, ki jih opravlja, trajanja izbrane storitve in obstoječih terminov, zato se termini nikoli ne prekrivajo. Frizerji vidijo svoj dnevni urnik in beležijo, ali je stranka prišla, administrator pa upravlja storitve, frizerje, delovni čas in stranke.

## Nameščena aplikacija

https://salonko.netlify.app

## CI/CD cevovod

Cevovod je opisan v datoteki .github/workflows/ci-cd.yml in se zažene ob vsakem pull requestu v vejo main in ob vsakem pushu na main.

- **lint** preveri kodo zaledja in odjemalca z ESLint. Če ESLint najde napako, job pade.
- **build** zgradi odjemalca z Vite in zaledje z esbuild v eno datoteko index.cjs ter oba rezultata shrani kot artefakta. Odvisnosti se predpomnijo glede na package-lock.json.
- **test** zažene teste enot z Vitest za zaledje in odjemalca ter poročilo o pokritosti kode shrani kot artefakt.
- **deploy** se izvede samo ob pushu na main in samo, če so lint, build in test uspešni. Zaledje namesti na Azure App Service, odjemalca pa na Netlify, oboje iz artefaktov joba build. Netlify zahteve na /api posreduje zaledju, katerega URL je nastavljen v spremenljivki okolja BACKEND_URL. Podatkovna baza teče v MongoDB Atlas.

## Tehnologije

| Področje | Tehnologije |
|---|---|
| Odjemalec (frontend) | React, TypeScript, Vite, React Router, Tailwind CSS |
| Zaledje (backend) | Node.js, Express, TypeScript, Zod |
| Podatkovna baza | MongoDB, Mongoose |
| Avtentikacija | JWT v piškotku httpOnly, bcrypt |
| Lokalni razvoj | Docker Compose, npm, ESLint, Prettier |
| Testiranje | Vitest, Supertest |

## Lokalni zagon

### Predpogoji

- Node.js 20 ali novejši in npm
- Docker Desktop (zagnan)

### 1. Zagon MongoDB v Dockerju

V korenski mapi projekta:

```bash
docker compose up -d
```

Ukaz zažene MongoDB 7 v vsebniku `salonko-mvp-mongo` kot replica set z enim vozliščem (`rs0`), ker rezervacija uporablja transakcije. Ob prvem zagonu počakajte približno 10 sekund, da `docker compose ps` pri vsebniku pokaže `healthy`. Podatki ostanejo v volumnu `mongo-data` tudi po `docker compose down`.

Če je na računalniku nameščen in zagnan tudi lokalni MongoDB, ga najprej ustavite (Windows: *Services* → *MongoDB Server* → *Stop*), ker uporablja ista vrata 27017.

### 2. Nastavitve zaledja

Kopirajte `backend/.env.example` v `backend/.env` in po želji spremenite `JWT_SECRET`.

### 3. Namestitev in zagon

V korenski mapi projekta:

```bash
npm install
npm run db:seed   # vnese testne podatke (izbriše obstoječe!)
npm run dev
```

- Odjemalec: http://localhost:5173
- Zaledje: http://localhost:3000 (npr. http://localhost:3000/api/health)

### Testni računi

Geslo za vse račune je `geslo123`.

| Vloga | E-pošta |
|---|---|
| Administrator | admin@salonko.si |
| Frizerji | nina@salonko.si, marko@salonko.si, lea@salonko.si |
| Stranka | ana@primer.si |

### Testi

```bash
npm test
```

Testi enot preverjajo izračun prostih začetnih ur (US-07).

### Preizkus po vlogah

Skripta `npm run db:seed` vnese tudi nekaj terminov stranke Ana, zato je mogoče vse funkcionalnosti MVP preizkusiti takoj.

| Vloga | Prijava | Kaj preizkusiti |
|---|---|---|
| Gost | brez prijave | Cenik in prosti termini (korak 1 čarovnika: storitve s trajanjem, ceno in frizerji; nato proste ure); ob »Prijava in potrditev« prijava ali registracija in vrnitev na izbrani termin |
| Stranka | ana@primer.si | Rezervacija (storitev → frizer ali »Kdorkoli prost« → dan → ura → potrditev), Moji termini (preklic, prestavitev, termin v manj kot 24 urah) |
| Frizer | nina@salonko.si | Moj urnik: današnji termin označi kot »Zaključen« ali »Neprihod«, prekliči prihodnji termin z razlogom |
| Administrator | admin@salonko.si | Storitve, Frizerji (nov frizer, storitve, delovni čas), Neprihodi (popravek v zaključen) |

## Agentno programiranje

Projekt je pripravljen za delo s kodirnim agentom **Claude Code**.

### Namestitev

1. Namestite Claude Code po navodilih na https://code.claude.com/docs in se prijavite.
2. Iz korenske mape repozitorija zaženite `claude`. Za strežnik GitHub MCP nastavite osebni žeton v spremenljivki okolja `GITHUB_PAT`. V Windows-u uporabite `setx GITHUB_PAT "<žeton>"` in nato odprite nov terminal.

### Datoteke za agenta

| Datoteka ali mapa | Namen |
|---|---|
| `AGENTS.md` | navodila za agenta: ukazi, struktura, konvencije, pravila in varnostne omejitve |
| `CLAUDE.md` | kaže na `AGENTS.md`, da Claude Code prebere ista navodila |
| `.claude/settings.json` | dovoljeni, prepovedani in potrjeni ukazi ter kavelj (hook) za ESLint |
| `.claude/hooks/lint-changed.mjs` | po vsaki agentovi spremembi zažene `eslint --fix` na spremenjeni datoteki |
| `.claude/skills/` | ponovljivi postopki: `spec-workflow`, `add-api-endpoint` |
| `.mcp.json` | strežnika MCP: `github` (pull requesti) in `salonko` (uporaba aplikacije) |
| `mcp-server/` | lasten strežnik MCP za Salonko, navodila v `mcp-server/README.md` |
| `docs/specs/` | specifikacije funkcionalnosti, razvitih z agentom (`spec.md`, `plan.md`, `tasks.md`) |

## Dokumentacija

- [01 – Zasnova rešitve](docs/01-zasnova-resitve.md)
- [02 – Funkcionalnosti in obseg projekta](docs/02-funkcionalnosti-in-obseg.md)
- [03 – Podatkovni model](docs/03-podatkovni-model.md)
- [04 – Arhitektura in tehnološki sklad](docs/04-arhitektura-in-tehnoloski-sklad.md)
- [05 – Uporabniške zgodbe](docs/05-uporabniske-zgodbe.md)
- [06 – Wireframes](docs/06-wireframes.md)
- [Arhitekturne odločitve (ADR)](docs/adr/)

## Struktura repozitorija

```
frontend/   aplikacija React (Vite)
backend/    REST API v Expressu
docs/       projektna dokumentacija, wireframi in ADR
```
