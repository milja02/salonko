# AGENTS.md

Navodila za kodirne agente, ki delajo na Salonku, aplikaciji za rezervacije v frizerskem salonu.
Pred vsako nalogo preberi to datoteko. Spremembe naj bodo majhne in osredotočene na nalogo.

## Ukazi

Vse zaženi iz korena repozitorija (npm workspaces: `backend`, `frontend`, `mcp-server`).

| Naloga                      | Ukaz                   |
| --------------------------- | ---------------------- |
| Namestitev                  | `npm install`          |
| Napravi env datoteko        | `cp backend/.env.example backend/.env` |
| Zagon MongoDB               | `docker compose up -d` |
| Testni podatki              | `npm run db:seed`      |
| Zagon backenda in frontenda | `npm run dev`          |
| Lint                        | `npm run lint`         |
| Testi                       | `npm test`             |
| Samo backend testi          | `npm test -w backend`  |
| Samo frontend testi         | `npm test -w frontend` |
| Zagon strežnika MCP         | `npm run mcp`          |
| Preverjanje tipov in build  | `npm run build`        |

- Backend teče na http://localhost:3000, frontend na http://localhost:5173
- Testni računi uporabljajo geslo `geslo123`: `admin@salonko.si`, `nina@salonko.si`, `ana@primer.si`.
- Backend potrebuje `backend/.env`. Če ga ni, prosi uporabnika, naj ga ustvari iz `backend/.env.example`.

## Struktura projekta

```
backend/src/
  app.ts              Express aplikacija, vsi routerji so tu montirani pod /api
  routes/             en router za vsako področje (auth, services, booking, appointments, hairdresser, admin*)
  services/           poslovna logika, ki jo delijo routi (availability, booking)
  models/             Mongoose modeli (User, Client, Hairdresser, Service, Appointment)
  lib/                čiste pomožne funkcije (time, slots, validation, errors) in njihovi unit testi
  middleware/auth.ts  JWT avtentikacija preko piškotka, requireAuth, requireRole
  seed.ts             testni podatki
frontend/src/
  App.tsx             poti, zaščitene z <RequireRole>
  api.ts              fetch ovojnica in vsi API tipi
  pages/<role>/       ena stran za vsak zaslon (admin, client, hairdresser)
  components/ui.tsx   skupne UI komponente (Button, Panel, Alert, PageTitle ...)
  format.ts           oblikovanje datuma, časa in cene
mcp-server/           strežnik MCP, prek katerega agent uporablja API Salonko
docs/                 projektna dokumentacija
.claude/              nastavitve agenta, hookovi in skilli
```

## Dokumentacija in kdaj jo brati

| Datoteka                                     | Preberi, ko                                                                 |
| -------------------------------------------- | --------------------------------------------------------------------------- |
| `docs/05-uporabniske-zgodbe.md`              | začneš katerokoli funkcionalnost; vsaka funkcionalnost se preslika v uporabniško zgodbo |
| `docs/03-podatkovni-model.md`                | dodajaš ali spreminjaš model ali polje                                      |
| `docs/04-arhitektura-in-tehnoloski-sklad.md` | dodajaš odvisnost ali spreminjaš, kako se deli med seboj komunicirajo       |
| `docs/adr/`                                  | sprejemaš odločitev, pri kateri obstaja več smiselnih možnosti              |
| `docs/specs/NNN-*/`                          | delaš na funkcionalnosti, ki že ima specifikacijo, plan in naloge           |
| `docs/02-funkcionalnosti-in-obseg.md`        | moraš vedeti, kaj sme in česa ne sme delati vsaka vloga                     |

## Konvencije kodiranja

- TypeScript povsod, način `strict`. Brez `any`, razen če to zahteva obstoječi vzorec; potem dodaj vrstico eslint disable, kot je v obstoječi kodi.
- Identifikatorji v angleščini: camelCase za spremenljivke in funkcije, PascalCase za komponente, modele in tipe.
- Besedila v UI-ju in sporočila API napak so v slovenščini, kot obstoječa koda.
- Backend routi:
  - validiraj vhod z Zod (`lib/validation.ts` vsebuje `objectId`, `dateString`, `timeString`),
  - async handlerje ovij v `asyncHandler`, za pričakovane napake vrzi `HttpError(status, message)`,
  - zaščiti z `requireAuth` in `requireRole(...)`,
  - vračaj DTO-je z `id: String(_id)`, nikoli surovih Mongoose dokumentov ali `passwordHash`.
- Statusne kode: 400 neveljaven vnos, 401 ni prijavljen, 403 napačna vloga ali ni lastnik, 404 ne obstaja, 409 konflikt stanja.
- Cene se shranjujejo v centih (celo število). Datumi so v lokalnem času, termini gredo po mreži 15 minut.
- Zapisi, ki spreminjajo več dokumentov, uporabljajo MongoDB transakcijo (glej `routes/hairdresser.ts`).
- Frontend: API kliči samo prek `api` v `api.ts` in tipe odgovorov dodaj tam. Uporabljaj komponente iz `components/ui.tsx`.
- Komentarji samo tam, kjer gre za kompromis, zaobilaznico ali tehnično odločitev, ki je koda sama ne pojasni. Ne opisuj, kaj koda dela.
- Logiko, ki jo želiš testirati, daj v čisto funkcijo v `backend/src/lib/` in jo tam testiraj.

## Git

- Delaj na feature veji in nikoli ne commit-uj direktno na `main`.
- Sporočila commit-ov sledijo stilu repozitorija: `tip: kratek opis v slovenščini`, kjer je tip `feat`, `fix`, `test`, `docs`, `refactor`, `chore` ali `ci`.
- Ena logična sprememba na commit.

## Pred zaključkom

1. Zaženi `npm run lint` in popravi vsako napako.
2. Zaženi `npm test` in preveri, da vsi testi prolazijo. Dodaj teste za novo logiko.
3. Zaženi `npm run build`, kad menjaš tipe, uvoze ali frontend.
4. Povzemi, kaj si spremenil, in navedi, kaj nisi mogel preveriti.

Ne reci, da je naloga končana, če lint, testi ali build ne uspejo.

## Pred spremembami vprašaj

Ne spreminjaj teh stvari brez izrecne potrditve uporabnika:

- `.github/workflows/`
- `backend/src/models/` in obstoječa polja v MongoDB dokumentih
- `backend/src/seed.ts`
- `docker-compose.yml`, datoteke `.env.example` in vsaka konfiguracija okolja
- `package.json` odvisnosti in `package-lock.json` - pred dodajanjem paketa vprašaj
- `.claude/settings.json`, `.mcp.json` in ta datoteka
- obstoječi ADR-ji v `docs/adr/` - namesto urejanja sprejetega dodaj nov ADR

## Varnostna pravila

- Branje in urejanje `.env` datotek je zavrnjeno. Nikoli ne izpisuj skrivnosti ali tokenov.
- `rm -rf`, `git push --force`, `git push -f`, `git reset --hard` in `git clean` so zavrnjeni.
- `git push`, `npm install` in urejanje zaščitenih poti zgoraj najprej vprašajo uporabnika.
- Hook zažene ESLint z `--fix` na vsaki datoteki, ki jo agent ureja (`.claude/hooks/lint-changed.mjs`). Če javi napake, jih popravi, preden nadaljuješ.

## MCP strežniki

Nastavljeni so v `.mcp.json`. Gesla in žetoni pridejo iz okoljskih spremenljivk, nikoli iz repozitorija.

- `github`: težave in pull requesti. Potrebuje `GITHUB_PAT` v okolju.
- `salonko`: uporablja zagnani API Salonko z računom agenta. Glej `mcp-server/README.md`. Pred uporabo zaženi backend. Kadar potrebuješ prave podatke iz aplikacije, uporabi ta strežnik namesto `curl`.
