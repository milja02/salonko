# 002 - Odsotnosti frizerjev

## Uporabniška zgodba

US-16: Kot frizer želim vnaprej vnesti proste dni in dopust, da me stranke ne morejo rezervirati, ko me ni.

## Kriteriji sprejemljivosti

1. Frizer vnese odsotnost z začetnim datumom, končnim datumom in razlogom, na primer »Letni dopust«.
2. Na dneve odsotnosti se proste začetne ure ne ponujajo, tudi če so v tedenskem delovnem času.
3. Odsotnost, ki se prekriva s potrjenimi termini, se ne shrani. Sistem izpiše termine, ki so v sporu.
4. Frizer lahko izbriše prihodnjo odsotnost. Pretekle odsotnosti se ohranijo.

## Odločitve

- Odsotnosti so v novi zbirki `absences` (`hairdresserId`, `startDate`, `endDate`, `reason`, `createdAt`). Odločitev je zapisana v ADR-0011.
- Datuma se shranita kot niz `LLLL-MM-DD`, enako kot drugje v API-ju, da ni težav s časovnimi pasovi.
- Odsotnost velja za cele dni.
- Stranka razloga odsotnosti ne vidi, vidi samo, da prostih ur ni.

## Izven obsega

- Delna odsotnost, na primer samo dopoldne.
- Odobritev odsotnosti s strani administratorja.
- Administratorjev pregled odsotnosti vseh frizerjev.
- Samodejni preklic terminov ob vnosu odsotnosti.
