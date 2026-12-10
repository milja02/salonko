# Strežnik MCP za Salonko

Strežnik MCP, ki kodirnemu agentu omogoča uporabo aplikacije Salonko prek obstoječega REST API-ja.
Zgrajen je z uradnim TypeScript SDK-jem (`@modelcontextprotocol/server`) in teče lokalno prek stdio.

Strežnik se prijavi kot ločen račun agenta (`agent@salonko.si`, vloga ADMIN) prek `POST /api/auth/login`
in vsakemu zahtevu pošlje piškotek `token`, ki ga vrne prijava. Ko piškotek poteče, se prijavi znova.

## Namestitev

1. Iz korenske mape repozitorija zaženi MongoDB in zaledje:

   ```bash
   docker compose up -d
   npm install
   npm run db:seed
   npm run dev
   ```

   `npm run db:seed` ustvari račun agenta. Pri tem izbriše vse obstoječe podatke.

2. Iz `mcp-server/.env.example` ustvari `mcp-server/.env` in vpiši geslo:

   ```
   SALONKO_API_URL=http://localhost:3000
   SALONKO_EMAIL=agent@salonko.si
   SALONKO_PASSWORD=<geslo računa agenta>
   ```

   Datoteka je v gitu ignorirana. Spremenljivke, ki so že nastavljene v okolju, imajo prednost pred datoteko.

3. Claude Code zaženi iz korenske mape repozitorija. Strežnik je v `.mcp.json` zapisan kot `salonko`, Claude Code pa ga zažene z ukazom `node --import tsx mcp-server/src/index.ts`. Ko te Claude Code vpraša, potrdi strežnik projekta, nato ga preveri z ukazom `/mcp`.

Za samostojen zagon strežnika uporabi `npm run mcp`.

### Uporaba z nameščeno aplikacijo

Strežnik lahko kliče tudi nameščeno zaledje. Ker seed na produkcijski bazi izbriše vse podatke, račun agenta tam ustvari skripta, ki doda ali posodobi samo ta račun:

```powershell
$env:MONGODB_URI = "<povezava do MongoDB Atlas>"
$env:AGENT_PASSWORD = "<močno geslo z vsaj 12 znaki>"
npm run agent:create -w backend
```

Nato v `mcp-server/.env` nastavi `SALONKO_API_URL=https://salonko.netlify.app` in isto geslo v `SALONKO_PASSWORD`.

## Orodja

| Orodje | Vrsta | Vhod | Kaj naredi |
|---|---|---|---|
| `list_services` | branje | `activeOnly?` | storitve z id-jem, trajanjem, ceno v evrih in oznako aktivnosti |
| `list_hairdressers` | branje | brez | frizerji s storitvami in tedenskim delovnim časom |
| `find_free_slots` | branje | `serviceId`, `date`, `hairdresserId?` | proste začetne ure za storitev na dan, z imeni frizerjev |
| `update_service` | pisanje | `serviceId` in vsaj eno od `name`, `durationMin`, `priceEur`, `description`, `active` | spremeni samo podana polja |

Vsak vhod Zod preveri, preden se pokliče API. Id-ji morajo biti 24-značni MongoDB id-ji, datumi v obliki `YYYY-MM-DD`, trajanja od 5 do 480 minut, cene pa od 0 do 1000 EUR z največ dvema decimalkama. Napake pri preverjanju in napake API-ja, na primer `Salonko API error 404: Storitev ne obstaja`, agent dobi kot napake orodja.

## Viri

| URI | Vsebina |
|---|---|
| `salonko://data-model` | zbirke, polja, enote (cene v centih, lokalni čas, mreža 15 minut) in poslovna pravila |

## Primer z agentom

Poziv v Claude Code-u:

> Podraži storitev Moško striženje za 10 % in povej mi, koliko prostih terminov ima Marko zanjo jutri.

Agent prebere `salonko://data-model` in pokliče:

1. `list_services`, da najde id in trenutno ceno storitve Moško striženje
2. `update_service` z id-jem storitve in novo vrednostjo `priceEur`
3. `list_hairdressers`, da najde Markov id
4. `find_free_slots` z id-jem storitve, Markovim id-jem in jutrišnjim datumom

Nova cena je nato vidna na strani »Storitve« in v čarovniku za rezervacijo.
