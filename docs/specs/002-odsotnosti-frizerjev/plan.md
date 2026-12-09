# 002 - Tehnični načrt

## Povzetek

Odsotnosti so nova zbirka `absences` (ADR-0011). Frizer jih vnaša in briše na novi strani »Odsotnosti« prek novega routerja `/api/hairdresser/absences`. Izračun prostih ur (`services/availability.ts`) ob vsaki zahtevi prebere odsotnosti frizerjev in na dneve odsotnosti ne vrne nobene ure (ADR-0010). Ker isti izračun uporablja tudi `isStillFree` v rezervacijski transakciji, odsotnost velja tudi za rezervacijo in prestavitev. Shranjevanje odsotnosti teče v transakciji, ki poveča `bookingVersion` frizerja (ADR-0009), da hkratna rezervacija ne zdrsne mimo preverjanja prekrivanja.

## Podatkovni model

- **Nova zbirka `absences`** (`backend/src/models/Absence.ts`, nov model):

  | Polje | Tip |
  |---|---|
  | \_id | ObjectId |
  | hairdresserId | ObjectId → `hairdressers` |
  | startDate | String `LLLL-MM-DD` |
  | endDate | String `LLLL-MM-DD` (vključno) |
  | reason | String |
  | createdAt | Date |

- Indeks `{ hairdresserId: 1, startDate: 1 }`. Primerjava nizov `LLLL-MM-DD` po abecedi je enaka primerjavi datumov, zato `$lte` / `$gte` na nizih deluje brez pretvorbe.
- Obstoječi modeli in polja se ne spreminjajo.
- **Nov ADR-0011** (`docs/adr/0011-odsotnosti-v-locenih-zbirki.md`): možnosti »zbirka `absences`« (izbrana, kot v `spec.md`) in »vgnezden seznam v `hairdressers`« (kot ADR-0007). Utemeljitev: odsotnosti rastejo skozi leta in se brišejo posamično, dokument frizerja pa je že vroča točka za rezervacije (`bookingVersion`).
- Posodobitev `docs/03-podatkovni-model.md` (zbirka, povezava `hairdressers – absences` 1 : N, diagram).

## Zaledje

| Metoda | Pot | Vloga | Opis | Odgovori |
|---|---|---|---|---|
| GET | `/api/hairdresser/absences` | HAIRDRESSER | nova; lastne odsotnosti `{ id, startDate, endDate, reason, deletable }`, urejene po `startDate` padajoče | 200, 401, 403 |
| POST | `/api/hairdresser/absences` | HAIRDRESSER | nova; shrani odsotnost, če ni konflikta s potrjenimi termini | 201 (DTO), 400, 401, 403, **409 termini v sporu** |
| DELETE | `/api/hairdresser/absences/:id` | HAIRDRESSER | nova; izbriše prihodnjo ali trenutno odsotnost | 204, 400 neveljaven id, 403 tuja odsotnost, 404, **409 pretekla** |

Obstoječe `GET /api/booking/days` in `GET /api/booking/slots` se ne spremenita po obliki; spremeni se samo vsebina odgovora (odsotni dnevi nimajo ur). Razlog odsotnosti ni v nobenem odgovoru za stranke.

### Nove in spremenjene datoteke

1. **`backend/src/lib/absences.ts`** (nova, čista, brez Mongoose):
   - `interface DateRange { startDate: string; endDate: string }`
   - `isAbsentOn(absences: DateRange[], dateKey: string): boolean` – `startDate <= dateKey <= endDate`
   - `absenceRange(startDate, endDate): { from: Date; to: Date }` – `from` = `parseDateKey(startDate)`, `to` = `addDays(parseDateKey(endDate), 1)` (izključno). Uporabi obstoječe `parseDateKey` in `addDays` iz `lib/time.ts`.
   - `rangesOverlap(a: DateRange, b: DateRange): boolean`
   - `isDeletable(absence: DateRange, today: string): boolean` – `endDate >= today`
   - `conflictMessage(conflicts: { startsAt: Date; clientName: string; serviceName: string }[]): string` – npr. »Odsotnosti ni mogoče shraniti, ker imate v tem času potrjene termine: 3. 11. 2026 09:30 (Ana Novak, Striženje), …«.
2. **`backend/src/lib/validation.ts`**: ostane nespremenjena, uporabijo se `dateString` in `objectId`. Shema `absenceSchema` je v routerju: `startDate`, `endDate` (`dateString`), `reason` (`trim().min(1, 'Vnesite razlog').max(100)`), z `refine` `startDate <= endDate` (»Končni datum ne sme biti pred začetnim«) in `startDate >= danes`; za začetni datum v preteklosti je sporočilo »Začetni datum ne sme biti v preteklosti«.
3. **`backend/src/routes/hairdresserAbsences.ts`** (nov router `hairdresserAbsencesRouter`, `requireAuth` in `requireRole('HAIRDRESSER')`), montiran v `app.ts` pod `/api/hairdresser/absences` **pred** obstoječim `/api/hairdresser`, da ga ta ne prestreže. DTO z `id: String(_id)`.
   - `POST`: v `session.withTransaction` (a) `Appointment.find({ hairdresserId, status: 'CONFIRMED', startsAt: { $lt: to }, endsAt: { $gt: from } }).session(session)` z `populate` stranke in storitve; če so zadetki, `HttpError(409, conflictMessage(...))`; (b) preverjanje prekrivanja z obstoječo odsotnostjo (409 »V tem času že imate vnesen prosti dan«); (c) `Absence.create([...], { session })`; (d) `Hairdresser.updateOne({ _id }, { $inc: { bookingVersion: 1 } }, { session })`. Vzorec je enak kot `inBookingTransaction` v `services/booking.ts`.
   - `DELETE`: `Absence.findById`; ni zadetka → 404; `hairdresserId` ni lastni → 403; `!isDeletable(absence, toDateKey(new Date()))` → 409 »Pretekle odsotnosti ni mogoče izbrisati«; sicer `deleteOne` in 204.
4. **`backend/src/services/availability.ts`**:
   - nova `absencesByHairdresser(hairdresserIds, dateKey, session?)`: `Absence.find({ hairdresserId: { $in }, startDate: { $lte: dateKey }, endDate: { $gte: dateKey } })`, vrne `Set<string>` id-jev frizerjev, ki so ta dan odsotni;
   - `freeSlots` pokliče `absencesByHairdresser` skupaj z `busyByHairdresser` (isti `session`) in frizerja v množici preskoči. Tako `isStillFree` v rezervaciji in prestavitvi odsotnost upošteva brez sprememb v `services/booking.ts`;
   - `workingIntervalsFor` ostane nespremenjena.
5. **`backend/src/routes/booking.ts`**, `/days`: `working` mora biti `false`, če so vsi frizerji ta dan odsotni (dan je »prosto«, ne »polno«). To zahteva izvoz pomožne funkcije iz `availability.ts` (npr. `absentHairdresserIds(ctx.hairdressers, day)`), ki jo uporabita `freeSlots` in `/days`.
6. **`backend/src/app.ts`**: montiranje novega routerja.

## Odjemalec

- **`api.ts`**: tip `Absence { id, startDate, endDate, reason, deletable }`.
- **`pages/hairdresser/AbsencesPage.tsx`** (nova): obrazec (začetni datum, končni datum, razlog, gumb »Dodaj odsotnost«) in tabela odsotnosti (Od, Do, Razlog, gumb »Izbriši« samo pri `deletable`, `window.confirm`). Napake, vključno z 409 in seznamom terminov v sporu, prikaže `<Alert>`; uporabljeni so `Button`, `Panel`, `PageTitle`, `Alert` iz `components/ui.tsx` in `dateShort` iz `format.ts`. Vzorec je enak kot `SchedulePage.tsx` (`Message`).
- **`App.tsx`**: pot `/absences` pod `RequireRole roles={['HAIRDRESSER']}`.
- **`components/Layout.tsx`**: v `LINKS.HAIRDRESSER` se doda `{ to: '/absences', label: 'Odsotnosti' }`.
- **`BookingPage.tsx`**: brez sprememb. Dan brez ur se že prikaže kot onemogočen (US-07, kriterij 5).

## Testi

Integracijskih testov za route v repozitoriju ni (kot v specifikaciji 001), zato so unit testi v **`backend/src/lib/absences.test.ts`** (Vitest):

- `isAbsentOn`: dan pred začetkom → false, prvi dan → true, vmesni dan → true, zadnji dan → true, dan po koncu → false, enodnevna odsotnost (`startDate === endDate`), več odsotnosti, prazen seznam;
- `absenceRange`: `to` je začetek dneva po `endDate` (tudi čez mejo meseca in leta);
- `rangesOverlap`: sosednja razpona (`endDate` prvega = `startDate` drugega) se prekrivata, razpona dan narazen ne;
- `isDeletable`: `endDate` včeraj → false, danes → true, prihodnost → true;
- `conflictMessage`: našteje vse termine in vsebuje čas, ime stranke in storitev.

Pot do baze (transakcija, filter terminov, `freeSlots`) se preveri ročno.

## Kriteriji in preverjanje

| Kriterij | Sprememba | Preverjanje |
|---|---|---|
| 1. vnos odsotnosti (od, do, razlog) | model `Absence`, `POST` in `GET /api/hairdresser/absences`, `AbsencesPage.tsx`, `api.ts`, `App.tsx`, `Layout.tsx` | ročno kot `nina@salonko.si`: vnos »Letni dopust« se pojavi v tabeli; prazen razlog in končni datum pred začetnim dasta 400 s slovenskim sporočilom; stranka na `POST` dobi 403 |
| 2. na dneve odsotnosti ni prostih ur | `absencesByHairdresser` in `freeSlots` v `availability.ts`, `working` v `/days` | unit test `isAbsentOn`; ročno kot gost na »Rezervacija«: dnevi odsotnosti so onemogočeni in `GET /api/booking/slots?date=…` vrne `[]`; pri »Kdorkoli prost« ure drugih frizerjev ostanejo; neposredna `POST /api/appointments` za odsoten dan vrne 409 (`SLOT_TAKEN`) |
| 3. prekrivanje s potrjenimi termini | preverjanje v transakciji v `POST`, `absenceRange`, `conflictMessage` | unit testi `absenceRange`, `conflictMessage`; ročno: za dan z obstoječim terminom `POST` vrne 409 z naštetimi termini in v `absences` ni novega zapisa; preklican termin ne povzroči konflikta; pregled kode: `find` terminov, `create` odsotnosti in `$inc bookingVersion` imajo `{ session }` |
| 4. brisanje prihodnje odsotnosti, pretekle ostanejo | `DELETE`, `isDeletable`, `deletable` v DTO | unit test `isDeletable`; ročno: prihodnja se izbriše (204) in dnevi so spet prosti; pretekla nima gumba, `DELETE` nanjo vrne 409; tuja odsotnost vrne 403 |
| Odločitev: stranka razloga ne vidi | `booking.ts` ostane brez polja `reason` | pregled kode in ročno: odgovora `/api/booking/days` in `/slots` ne vsebujeta razloga; stranka na `GET /api/hairdresser/absences` dobi 403 |
| Odločitev: datumi kot niz | `startDate`, `endDate` kot `String`, `dateString` | pregled kode; `npm run build` |

Pred zaključkom: `npm run lint`, `npm test`, `npm run build` (spreminjajo se tipi in frontend).

## Tveganja

- **Tekma med vnosom odsotnosti in rezervacijo:** brez `bookingVersion` bi rezervacija, ki teče sočasno z vnosom, lahko potrdila termin v odsotnosti. Zato `POST` teče v transakciji s `$inc bookingVersion`, kot ADR-0009. Rezervacija po tem vidi odsotnost, ker `isStillFree` bere z isto sejo.
- **Stroški izračuna:** `/days` pokliče `freeSlots` za vsak dan (do 31-krat), vsak klic pa doda eno poizvedbo po odsotnostih. Za en salon je to sprejemljivo (ADR-0010); indeks `{ hairdresserId, startDate }` pokrije filter.
- **Obstoječi termini ob brisanju odsotnosti:** brisanje nič ne preverja, ker odsotnost termine že preprečuje.
- **Odsotnost, ki se začne danes:** če frizer vnese odsotnost od danes, se ure, ki so že minile, ne spremenijo; potrjeni termini kasneje danes pa povzročijo 409 (kriterij 3). To je želeno vedenje.
- **Prikaz seznama konfliktov:** `HttpError` nosi samo sporočilo in `fieldErrors`, zato so termini v sporu del besedila sporočila (en termin na vrstico bi zahteval razširitev `errorHandler`).
- **Pot `/api/hairdresser/absences`:** `hairdresserRouter` je montiran na `/api/hairdresser` in ima `use(requireAuth, requireRole)`. Nov router mora biti montiran pred njim ali pa je ujemanje poti neodvisno (v Expressu ni konflikta, ker `hairdresserRouter` nima poti `/absences`; vrstni red je zgolj varnostni).

## Odprta vprašanja

Vsa vprašanja so razrešena (odločitve uporabnika):

1. **Številka ADR:** odsotnosti dobijo ADR-0011. Napačna referenca v ADR-0009 je popravljena v ADR-0003 (replica set je opisan tam), z izrecno potrditvijo uporabnika.
2. **Odsotnost v preteklosti:** zavrne se (400 »Začetni datum ne sme biti v preteklosti«).
3. **Prekrivanje z drugo odsotnostjo:** zavrne se (409).
4. **Brisanje:** izbrisljiva je vsaka odsotnost z `endDate >= danes`, tudi trenutno potekajoča.
5. **Termini v sporu:** izpišejo se v besedilu sporočila 409, brez sprememb `errorHandler` in `api.ts`.
6. **Nov model:** `backend/src/models/Absence.ts` je potrjen.
7. **Dolžina razloga:** največ 100 znakov.
