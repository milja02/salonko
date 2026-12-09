# 002 - Naloge

Vsaka naloga je en commit (`feat(US-16): ...`, `test(US-16): ...`, `docs(US-16): ...`). Po vsaki nalogi morata `npm run lint` in `npm test` uspeti.

## Zaledje: logika

- [x] T1 - čista logika odsotnosti z unit testi
  - Datoteke: `backend/src/lib/absences.ts` (nova), `backend/src/lib/absences.test.ts` (nova)
  - Vsebina: `DateRange`, `isAbsentOn`, `absenceRange` (uporabi `parseDateKey` in `addDays` iz `lib/time.ts`), `rangesOverlap`, `isDeletable`, `conflictMessage`.
  - Preverjanje: `npm test -w backend`; testi pokrivajo primere iz razdelka »Testi« v `plan.md`: `isAbsentOn` (pred začetkom, prvi, vmesni, zadnji dan, po koncu, enodnevna, več odsotnosti, prazen seznam), `absenceRange` (čez mejo meseca in leta), `rangesOverlap` (sosednja razpona se prekrivata, dan narazen ne), `isDeletable` (včeraj, danes, prihodnost), `conflictMessage` (čas, stranka, storitev).

- [x] T2 - model `Absence` (potrjeno za zaščiteno pot `backend/src/models/`)
  - Datoteke: `backend/src/models/Absence.ts` (nova)
  - Vsebina: polja `hairdresserId`, `startDate`, `endDate` (niza `LLLL-MM-DD`), `reason`, `createdAt` (`timestamps: { createdAt: true, updatedAt: false }`); indeks `{ hairdresserId: 1, startDate: 1 }`; zbirka `absences`. Obstoječi modeli se ne spreminjajo.
  - Preverjanje: `npm run lint`; `npm run build -w backend` (tipi); pregled kode: shema ustreza razdelku »Podatkovni model« v `plan.md`.

- [x] T3 - izračun prostih ur upošteva odsotnosti (kriterij 2)
  - Datoteke: `backend/src/services/availability.ts`
  - Vsebina: `absentHairdresserIds(hairdresserIds, day, session?)` vrne `Set<string>` frizerjev, ki so na dan odsotni (poizvedba `startDate <= dateKey <= endDate` po `toDateKey(day)`); `freeSlots` jo pokliče z istim `session` in frizerje v množici preskoči. `workingIntervalsFor` in `services/booking.ts` ostaneta nespremenjena.
  - Preverjanje: lint in testi uspejo; ročno po T5 (ali z odsotnostjo, vneseno v bazo): `GET /api/booking/slots?date=…` za dan odsotnosti vrne `[]`, pri »Kdorkoli prost« ostanejo ure drugih frizerjev; `POST /api/appointments` za ta dan vrne 409 `SLOT_TAKEN`.

- [x] T4 - dan odsotnosti je »prosto«, ne »polno«
  - Datoteke: `backend/src/routes/booking.ts`
  - Vsebina: v `/days` je `working` false tudi takrat, ko so vsi frizerji na dan odsotni (uporabi `absentHairdresserIds` iz T3).
  - Preverjanje: lint in testi uspejo; ročno: `GET /api/booking/days` za dan odsotnosti vrne `working: false` in `slots: 0`; ko je odsoten samo eden od dveh frizerjev, je `working` true.

## Zaledje: poti

- [x] T5 - seznam in vnos odsotnosti (kriterija 1 in 3)
  - Datoteke: `backend/src/routes/hairdresserAbsences.ts` (nova), `backend/src/app.ts`
  - Vsebina: router `hairdresserAbsencesRouter` z `requireAuth` in `requireRole('HAIRDRESSER')`, montiran pod `/api/hairdresser/absences` pred `/api/hairdresser`. `GET /` vrne `{ id, startDate, endDate, reason, deletable }` po `startDate` padajoče. `POST /` validira z Zod (`dateString`, razlog `trim().min(1, 'Vnesite razlog').max(100)`, `startDate <= endDate`, `startDate >= danes`) in v `session.withTransaction` preveri potrjene termine v obdobju (409 z `conflictMessage`), prekrivanje z drugo odsotnostjo (409 »V tem času že imate vnesen prosti dan«), shrani odsotnost in poveča `bookingVersion` frizerja.
  - Preverjanje: lint in testi uspejo; ročno kot `nina@salonko.si`: veljaven vnos vrne 201; prazen razlog, končni datum pred začetnim in začetni datum v preteklosti vrnejo 400 s slovenskim sporočilom; dan z obstoječim potrjenim terminom vrne 409 z naštetimi termini in brez novega zapisa; preklican termin ne povzroči konflikta; prekrivajoča odsotnost vrne 409; stranka dobi 403; pregled kode: `find` terminov, `create` in `$inc bookingVersion` imajo `{ session }`.

- [x] T6 - brisanje odsotnosti (kriterij 4)
  - Datoteke: `backend/src/routes/hairdresserAbsences.ts`
  - Vsebina: `DELETE /:id`: `objectId.parse`; ni zadetka 404; tuja odsotnost 403; `!isDeletable(...)` 409 »Pretekle odsotnosti ni mogoče izbrisati«; sicer `deleteOne` in 204.
  - Preverjanje: lint in testi uspejo; ročno: prihodnja in trenutno potekajoča odsotnost se izbrišeta (204) in dnevi so spet prosti; pretekla vrne 409 in ostane v seznamu (v bazo jo je treba vnesti ročno, ker je API ne sprejme); tuja odsotnost 403; neveljaven id 400; neobstoječ id 404.

## Frontend

- [x] T7 - tip API
  - Datoteke: `frontend/src/api.ts`
  - Vsebina: `Absence { id, startDate, endDate, reason, deletable }`.
  - Preverjanje: `npm run build`.

- [x] T8 - stran »Odsotnosti« (kriteriji 1, 3 in 4)
  - Datoteke: `frontend/src/pages/hairdresser/AbsencesPage.tsx` (nova), `frontend/src/App.tsx`, `frontend/src/components/Layout.tsx`
  - Vsebina: obrazec (začetni datum, končni datum, razlog, »Dodaj odsotnost«) in tabela (Od, Do, Razlog, »Izbriši« samo pri `deletable`, z `window.confirm`). Napake (tudi 409 s seznamom terminov) in uspeh prikaže `Alert`. Pot `/absences` pod `RequireRole roles={['HAIRDRESSER']}`, povezava »Odsotnosti« v `LINKS.HAIRDRESSER`. Uporabi komponente iz `components/ui.tsx` in `api` iz `api.ts`.
  - Preverjanje: `npm run lint`, `npm run build`; ročno kot `nina@salonko.si`: vnos »Letni dopust« se pokaže v tabeli, konflikt prikaže termine v sporu, pretekla odsotnost nima gumba »Izbriši«, brisanje prihodnje deluje; kot stranka dnevi odsotnosti na »Rezervacija« niso izbirni in razloga ni nikjer.

## Dokumentacija

- [x] T9 - ADR-0011
  - Datoteke: `docs/adr/0011-odsotnosti-v-locenih-zbirki.md` (nova, po `adr-template.md`)
  - Vsebina: možnosti »zbirka `absences`« (izbrana) in »vgnezden seznam v `hairdressers`« (kot ADR-0007), utemeljitev in posledice po `plan.md`. Obstoječi ADR-ji se ne urejajo.
  - Preverjanje: pregled; oblika (okvir, razdelki) je enaka kot v ADR-0009 in ADR-0010.

- [x] T10 - podatkovni model
  - Datoteke: `docs/03-podatkovni-model.md`
  - Vsebina: zbirka `absences`, povezava `hairdressers – absences` (1 : N) in razred v diagramu.
  - Preverjanje: pregled; polja ustrezajo `Absence.ts`.

- [x] T11 - zaključek funkcionalnosti
  - Datoteke: `docs/05-uporabniske-zgodbe.md`, `docs/07-pregled-projekta.md`
  - Vsebina: tabela stanja za US-16 in opomba o implementaciji.
  - Preverjanje: `npm run lint`, `npm test`, `npm run build` uspejo; vsi kriteriji iz tabele »Kriteriji in preverjanje« v `plan.md` so ročno preverjeni.

## Odstopanja od načrta

Stran »Odsotnosti« ni bila preverjena v brskalniku (samo lint in build); API je bil preverjen s curl. Primer, ko je odsoten samo eden od več frizerjev (`working` ostane true), ni bil preverjen z resničnimi podatki.
