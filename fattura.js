/* Fattura Facile – crea il file XML FatturaPA per chi è in regime forfettario (FreeShelf, licenza MIT).
   Formato: fattura ordinaria FPR12 (verso privati e aziende), specifiche tecniche dell'Agenzia delle Entrate.
   Controllo con lo schema 1.2.4 (specifiche tecniche 1.10 del 20/11/2026, utilizzabili dall'11/1/2027).
   Rispetto alla 1.2.2 cambiano solo i valori ammessi (TD29 e RF20 con la 1.2.3, RF21 con la 1.2.4) e i riferimenti
   normativi nelle descrizioni: i campi usati qui (TD01, RF19, N2.2, TC22, bollo virtuale) restano identici.
   RF19 nelle specifiche 1.10: "Regime forfetario (Artt. 232-243, D.Lgs. 117/2026)". */

export const SOGLIA_BOLLO = 77.47;      // sopra questo importo non soggetto a IVA va il bollo da 2 € (DPR 642/1972, tariffa art. 13)
export const BOLLO = 2;
export const RIVALSA_INPS = 0.04;       // facoltativa, solo per chi è iscritto alla Gestione separata (L. 662/1996, art. 1 c. 212)

/* diciture: fino al 31/12/2026 si citano i commi 54-89 della L. 190/2014;
   dal 1/1/2027 il regime è negli artt. 232-243 del D.Lgs. 117/2026 (Testo unico imposte sui redditi) */
export function diciture(data) {
  const nuovo = String(data) >= "2027-01-01";
  return nuovo ? {
    riferimento: "Regime forfetario artt. 232-243 D.Lgs. 117/2026 - operazione senza applicazione dell'IVA",
    causale: "Operazione effettuata in regime forfetario (artt. 232-243 D.Lgs. 117/2026): senza applicazione dell'IVA e non soggetta a ritenuta d'acconto."
  } : {
    riferimento: "Operazione senza IVA ex art. 1, commi 54-89, L. 190/2014 - Regime forfettario",
    causale: "Operazione effettuata ai sensi dell'art. 1, commi 54-89, L. 190/2014 (regime forfettario): senza applicazione dell'IVA e non soggetta a ritenuta d'acconto (art. 1, c. 67)."
  };
}
export const DICITURA_BOLLO = "Imposta di bollo da 2 euro assolta in modo virtuale ai sensi del DM 17 giugno 2014.";

const r2 = n => Math.round((+n + Number.EPSILON) * 100) / 100;
export const fmt2 = n => r2(n).toFixed(2);

/* i campi di testo della fattura accettano solo caratteri latini (Basic Latin + Latin-1) */
export function latino(s, max) {
  let t = String(s ?? "")
    .replace(/[‘’‛′]/g, "'").replace(/[“”„″]/g, '"')
    .replace(/[–—−]/g, "-").replace(/…/g, "...").replace(/€/g, "EUR")
    .replace(/[   ]/g, " ").replace(/\s+/g, " ").trim();
  t = [...t].map(c => c.charCodeAt(0) <= 0xFF ? c : "").join("");
  return max ? t.slice(0, max) : t;
}
const x = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/* ---------- controlli sui dati ---------- */
export function partitaIvaValida(p) {
  p = String(p || "").replace(/\s/g, "");
  if (!/^\d{11}$/.test(p)) return false;
  let s = 0;
  for (let i = 0; i < 10; i++) { let d = +p[i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } s += d; }
  return (10 - s % 10) % 10 === +p[10];
}
export function codiceFiscaleValido(cf) {
  cf = String(cf || "").toUpperCase().replace(/\s/g, "");
  if (/^\d{11}$/.test(cf)) return partitaIvaValida(cf); // CF numerico di società
  if (!/^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/.test(cf)) return false;
  const dispari = { 0: 1, 1: 0, 2: 5, 3: 7, 4: 9, 5: 13, 6: 15, 7: 17, 8: 19, 9: 21, A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15, H: 17, I: 19, J: 21, K: 2, L: 4, M: 18, N: 20, O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14, U: 16, V: 10, W: 22, X: 25, Y: 24, Z: 23 };
  let s = 0;
  for (let i = 0; i < 15; i++) {
    const c = cf[i];
    if (i % 2 === 0) s += dispari[c];
    else s += /\d/.test(c) ? +c : c.charCodeAt(0) - 65;
  }
  return String.fromCharCode(65 + s % 26) === cf[15];
}

/* ---------- calcolo ---------- */
/* f = { emittente, cliente, numero, data, righe:[{descrizione, quantita, prezzo}], rivalsa:bool, bolloACarico:"cliente"|"mio",
         pagamento:{ iban, scadenza, beneficiario } , note } */
export function calcola(f) {
  const righe = (f.righe || []).filter(r => latino(r.descrizione) || +r.prezzo).map(r => {
    const q = +r.quantita > 0 ? +r.quantita : 1, p = +r.prezzo || 0;
    return { descrizione: latino(r.descrizione, 1000), quantita: q, prezzo: p, totale: r2(q * p) };
  });
  const compensi = r2(righe.reduce((a, r) => a + r.totale, 0));
  const rivalsa = f.rivalsa && f.emittente?.cassa === "gs" ? r2(compensi * RIVALSA_INPS) : 0;
  const soggettoBollo = r2(compensi + rivalsa);
  const bollo = soggettoBollo > SOGLIA_BOLLO;
  const bolloAddebitato = bollo && f.bolloACarico !== "mio" ? BOLLO : 0;
  const totale = r2(compensi + rivalsa + bolloAddebitato);
  return { righe, compensi, rivalsa, bollo, bolloAddebitato, totale };
}

/* ---------- controllo completo prima di creare il file ---------- */
export function controlla(f) {
  const e = [], E = f.emittente || {}, C = f.cliente || {};
  const piva = String(E.partitaIva || "").replace(/\s/g, "");
  if (!partitaIvaValida(piva)) e.push({ campo: "partitaIva", testo: "La tua partita IVA non è valida: controlla le 11 cifre." });
  if (!codiceFiscaleValido(E.codiceFiscale)) e.push({ campo: "codiceFiscale", testo: "Il tuo codice fiscale non è valido." });
  if (!latino(E.nome) || !latino(E.cognome)) e.push({ campo: "nome", testo: "Scrivi nome e cognome come risultano dalla partita IVA." });
  if (!latino(E.indirizzo)) e.push({ campo: "indirizzo", testo: "Manca il tuo indirizzo (sede dell'attività o residenza)." });
  if (!/^\d{5}$/.test(E.cap || "")) e.push({ campo: "cap", testo: "Il tuo CAP deve avere 5 cifre." });
  if (!latino(E.comune)) e.push({ campo: "comune", testo: "Manca il tuo comune." });
  if (!/^[A-Z]{2}$/.test(String(E.provincia || "").toUpperCase())) e.push({ campo: "provincia", testo: "La tua provincia va scritta con la sigla di 2 lettere (es. PD)." });
  if (E.iban && !ibanValido(E.iban)) e.push({ campo: "iban", testo: "L'IBAN non sembra corretto: controllalo." });

  if (C.tipo === "privato") {
    if (!codiceFiscaleValido(C.codiceFiscale)) e.push({ campo: "c-codiceFiscale", testo: "Il codice fiscale del cliente non è valido." });
    if (!latino(C.nome) || !latino(C.cognome)) e.push({ campo: "c-nome", testo: "Scrivi nome e cognome del cliente." });
  } else {
    if (!partitaIvaValida(C.partitaIva)) e.push({ campo: "c-partitaIva", testo: "La partita IVA del cliente non è valida." });
    if (!latino(C.denominazione)) e.push({ campo: "c-denominazione", testo: "Scrivi il nome dell'azienda o del professionista." });
    const cd = String(C.codiceDestinatario || "").toUpperCase().trim();
    if (cd && !/^[A-Z0-9]{7}$/.test(cd)) e.push({ campo: "c-codiceDestinatario", testo: "Il codice destinatario ha 7 caratteri (lettere e numeri)." });
    if (C.pec && !/^.+@.+\..+$/.test(C.pec)) e.push({ campo: "c-pec", testo: "L'indirizzo PEC del cliente non sembra corretto." });
  }
  if (!latino(C.indirizzo)) e.push({ campo: "c-indirizzo", testo: "Manca l'indirizzo del cliente." });
  if (!/^\d{5}$/.test(C.cap || "")) e.push({ campo: "c-cap", testo: "Il CAP del cliente deve avere 5 cifre." });
  if (!latino(C.comune)) e.push({ campo: "c-comune", testo: "Manca il comune del cliente." });
  if (C.provincia && !/^[A-Z]{2}$/.test(String(C.provincia).toUpperCase())) e.push({ campo: "c-provincia", testo: "La provincia del cliente va scritta con 2 lettere." });

  if (!latino(f.numero)) e.push({ campo: "numero", testo: "Manca il numero della fattura." });
  else if (!/\d/.test(f.numero)) e.push({ campo: "numero", testo: "Il numero della fattura deve contenere almeno una cifra." });
  if (f.data && f.data > new Date(Date.now() + 864e5).toISOString().slice(0, 10)) e.push({ campo: "data", testo: "La data non può essere nel futuro: il Sistema di Interscambio scarterebbe la fattura." });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.data || "")) e.push({ campo: "data", testo: "Manca la data della fattura." });
  const c = calcola(f);
  if (!c.righe.length) e.push({ campo: "righe", testo: "Aggiungi almeno una riga con descrizione e importo." });
  if (c.righe.some(r => !r.descrizione)) e.push({ campo: "righe", testo: "Ogni riga ha bisogno di una descrizione." });
  if (c.righe.some(r => r.prezzo < 0)) e.push({ campo: "righe", testo: "Gli importi non possono essere negativi: per uno storno serve una nota di credito." });
  if (c.totale <= 0 && c.righe.length) e.push({ campo: "righe", testo: "Il totale deve essere maggiore di zero." });
  return e;
}

export function ibanValido(iban) {
  const s = String(iban || "").replace(/\s/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false;
  const r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55);
  let m = 0; for (const d of r) m = (m * 10 + +d) % 97;
  return m === 1;
}

/* ---------- XML ---------- */
export function creaXml(f, progressivoInvio = "00001") {
  const E = f.emittente, C = f.cliente, c = calcola(f), dic = diciture(f.data);
  const piva = String(E.partitaIva).replace(/\s/g, ""), cf = String(E.codiceFiscale).toUpperCase().replace(/\s/g, "");
  const privato = C.tipo === "privato";
  const cd = privato ? "0000000" : (String(C.codiceDestinatario || "").toUpperCase().trim() || "0000000");
  const pec = !privato && cd === "0000000" && C.pec ? String(C.pec).trim() : "";
  const t = (nome, val, max) => val === undefined || val === null || val === "" ? "" : `<${nome}>${x(max ? latino(val, max) : val)}</${nome}>`;
  const sede = s => `<Sede>${t("Indirizzo", s.indirizzo, 60)}${t("NumeroCivico", s.civico, 8)}${t("CAP", s.cap)}${t("Comune", s.comune, 60)}${t("Provincia", s.provincia ? String(s.provincia).toUpperCase() : "")}<Nazione>IT</Nazione></Sede>`;

  const linee = c.righe.map((r, i) => `<DettaglioLinee><NumeroLinea>${i + 1}</NumeroLinea>${t("Descrizione", r.descrizione, 1000)}${r.quantita !== 1 ? `<Quantita>${r.quantita.toFixed(2)}</Quantita>` : ""}<PrezzoUnitario>${fmt2(r.prezzo)}</PrezzoUnitario><PrezzoTotale>${fmt2(r.totale)}</PrezzoTotale><AliquotaIVA>0.00</AliquotaIVA><Natura>N2.2</Natura></DettaglioLinee>`);
  if (c.bolloAddebitato) linee.push(`<DettaglioLinee><NumeroLinea>${linee.length + 1}</NumeroLinea><Descrizione>Rimborso imposta di bollo</Descrizione><PrezzoUnitario>2.00</PrezzoUnitario><PrezzoTotale>2.00</PrezzoTotale><AliquotaIVA>0.00</AliquotaIVA><Natura>N2.2</Natura></DettaglioLinee>`);

  const causali = [dic.causale];
  if (c.bollo) causali.push(DICITURA_BOLLO);
  if (f.note) causali.push(latino(f.note, 200));

  const iban = E.iban ? String(E.iban).replace(/\s/g, "").toUpperCase() : "";
  const pagamento = iban ? `<DatiPagamento><CondizioniPagamento>TP02</CondizioniPagamento><DettaglioPagamento>${t("Beneficiario", E.beneficiario || `${E.nome} ${E.cognome}`, 200)}<ModalitaPagamento>MP05</ModalitaPagamento>${f.scadenza ? `<DataScadenzaPagamento>${f.scadenza}</DataScadenzaPagamento>` : ""}<ImportoPagamento>${fmt2(c.totale)}</ImportoPagamento><IBAN>${iban}</IBAN></DettaglioPagamento></DatiPagamento>` : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<p:FatturaElettronica versione="FPR12" xmlns:p="http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<FatturaElettronicaHeader>
<DatiTrasmissione><IdTrasmittente><IdPaese>IT</IdPaese><IdCodice>${x(cf)}</IdCodice></IdTrasmittente><ProgressivoInvio>${x(progressivoInvio)}</ProgressivoInvio><FormatoTrasmissione>FPR12</FormatoTrasmissione><CodiceDestinatario>${cd}</CodiceDestinatario>${pec ? `<PECDestinatario>${x(pec)}</PECDestinatario>` : ""}</DatiTrasmissione>
<CedentePrestatore><DatiAnagrafici><IdFiscaleIVA><IdPaese>IT</IdPaese><IdCodice>${piva}</IdCodice></IdFiscaleIVA><CodiceFiscale>${x(cf)}</CodiceFiscale><Anagrafica>${t("Nome", E.nome, 60)}${t("Cognome", E.cognome, 60)}</Anagrafica><RegimeFiscale>RF19</RegimeFiscale></DatiAnagrafici>${sede(E)}${E.email || E.telefono ? `<Contatti>${t("Telefono", E.telefono ? String(E.telefono).replace(/[^\d+]/g, "").slice(0, 12) : "")}${t("Email", E.email)}</Contatti>` : ""}</CedentePrestatore>
<CessionarioCommittente><DatiAnagrafici>${privato ? "" : `<IdFiscaleIVA><IdPaese>IT</IdPaese><IdCodice>${String(C.partitaIva).replace(/\s/g, "")}</IdCodice></IdFiscaleIVA>`}${C.codiceFiscale ? `<CodiceFiscale>${x(String(C.codiceFiscale).toUpperCase().replace(/\s/g, ""))}</CodiceFiscale>` : ""}<Anagrafica>${privato ? t("Nome", C.nome, 60) + t("Cognome", C.cognome, 60) : t("Denominazione", C.denominazione, 80)}</Anagrafica></DatiAnagrafici>${sede(C)}</CessionarioCommittente>
</FatturaElettronicaHeader>
<FatturaElettronicaBody>
<DatiGenerali><DatiGeneraliDocumento><TipoDocumento>TD01</TipoDocumento><Divisa>EUR</Divisa><Data>${f.data}</Data><Numero>${x(latino(f.numero, 20))}</Numero>${c.bollo ? "<DatiBollo><BolloVirtuale>SI</BolloVirtuale><ImportoBollo>2.00</ImportoBollo></DatiBollo>" : ""}${c.rivalsa ? `<DatiCassaPrevidenziale><TipoCassa>TC22</TipoCassa><AlCassa>4.00</AlCassa><ImportoContributoCassa>${fmt2(c.rivalsa)}</ImportoContributoCassa><ImponibileCassa>${fmt2(c.compensi)}</ImponibileCassa><AliquotaIVA>0.00</AliquotaIVA><Natura>N2.2</Natura></DatiCassaPrevidenziale>` : ""}<ImportoTotaleDocumento>${fmt2(c.totale)}</ImportoTotaleDocumento>${causali.map(s => `<Causale>${x(latino(s, 200))}</Causale>`).join("")}</DatiGeneraliDocumento></DatiGenerali>
<DatiBeniServizi>${linee.join("")}<DatiRiepilogo><AliquotaIVA>0.00</AliquotaIVA><Natura>N2.2</Natura><ImponibileImporto>${fmt2(c.compensi + c.rivalsa + c.bolloAddebitato)}</ImponibileImporto><Imposta>0.00</Imposta><RiferimentoNormativo>${x(latino(dic.riferimento, 100))}</RiferimentoNormativo></DatiRiepilogo></DatiBeniServizi>
${pagamento}
</FatturaElettronicaBody>
</p:FatturaElettronica>
`;
}

/* nome del file: IT + partita IVA + _ + progressivo di 5 caratteri (lettere e numeri) */
export function nomeFile(partitaIva, n) {
  return `IT${String(partitaIva).replace(/\s/g, "")}_${Number(n).toString(36).toUpperCase().padStart(5, "0").slice(-5)}.xml`;
}
