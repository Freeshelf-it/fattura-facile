# Fattura Facile

Un programma gratuito di [FreeShelf](https://freeshelf-it.github.io/) per creare la **fattura elettronica di chi è in regime forfettario**, senza abbonamento.

**Usalo qui: https://freeshelf-it.github.io/fattura-facile/**

- Crea il file XML nel formato ufficiale FatturaPA (fattura ordinaria FPR12, tipo documento TD01) verso privati, aziende e professionisti
- Regime forfettario già impostato: regime fiscale RF19, natura N2.2 (operazione non soggetta a IVA), dicitura di legge (aggiornata ai nuovi riferimenti dal 1° gennaio 2027)
- Bollo virtuale da 2 € sopra 77,47 €, con la scelta di addebitarlo al cliente
- Rivalsa INPS del 4% per chi è in Gestione separata (cassa TC22)
- Pagamento con bonifico (IBAN) e scadenza
- Ogni file viene **controllato sullo schema XSD ufficiale** (con libxml2 compilato per il browser) prima di essere scaricato
- Copia di cortesia da stampare o salvare in PDF, archivio delle fatture, totale dell'anno rispetto alla soglia di 85.000 €, copia di sicurezza

Il file si carica poi gratis sul portale **Fatture e Corrispettivi** dell'Agenzia delle Entrate (non serve la firma digitale per le fatture tra privati).

Tutto resta nel browser: nessun account, nessun server.

## Cosa non fa

Fatture verso la Pubblica Amministrazione (richiedono formato FPA12 e firma), clienti esteri, note di credito, casse professionali con contributo integrativo, invio diretto al Sistema di Interscambio.

## File

- `fattura.js` – calcoli, controlli (partita IVA, codice fiscale, IBAN) e creazione dell'XML
- `index.html` – interfaccia, anteprima, archivio
- `schema-fatturapa.xsd` – schema ufficiale FatturaPA 1.2.4 (Schema_VFPR12_v1.2.4.xsd, specifiche tecniche 1.10 dell'Agenzia delle Entrate, 20 novembre 2026)

Codice sotto licenza MIT. Non è consulenza fiscale: in caso di dubbi rivolgiti a un commercialista o a un CAF.
