---
status: "sprejeto"
date: 2026-12-09
decision-makers: milja02
---

# Odsotnosti frizerjev v ločeni zbirki absences

## Kontekst in opis problema

Frizer vnaša proste dni in dopust (US-16). Odsotnosti se kopičijo skozi leta, pretekle se ohranijo, prihodnje pa se brišejo posamično. Odločiti se moramo, kje jih shranimo.

## Obravnavane možnosti

* Ločena zbirka absences z referenco na frizerja
* Vgnezden seznam v dokumentu frizerja (kot delovni čas, ADR-0007)

## Odločitev

Izbrana možnost: »Ločena zbirka absences z referenco na frizerja«, ker odsotnosti za razliko od delovnega časa rastejo skozi čas in se brišejo posamično, dokument frizerja pa je že mesto, kamor pišejo hkratne rezervacije (ADR-0009). Datuma sta shranjena kot niza `LLLL-MM-DD`, ker so tudi drugi datumi v API-ju takšni in ni težav s časovnimi pasovi; primerjava nizov je enaka primerjavi datumov.

### Posledice

* Dobro, ker se dokument frizerja ne veča z odsotnostmi in se posamezna odsotnost enostavno izbriše.
* Dobro, ker izračun prostih terminov (ADR-0010) odsotnosti prebere z eno poizvedbo po indeksu `hairdresserId` in `startDate`.
* Slabo, ker je pri izračunu prostih terminov ena poizvedba več, vnos odsotnosti pa mora biti v transakciji z dokumentom frizerja (`bookingVersion`), da hkratna rezervacija ne zdrsne v odsotnost.
