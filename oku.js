// Accessible (OKU) bays – MVP Must-Have #4: accessible-bay mode.
// A car park has OKU bays if its block in lots.js has `okuBays: <number>`.
// OKU bays are counted separately from regular spaces.

export const okuBays = (lot) => Math.max(0, Number(lot.okuBays) || 0);
export const okuOccupied = (lot) => Math.min(okuBays(lot), Math.max(0, Number(lot.okuOccupied) || 0));
export const freeOku = (lot) => okuBays(lot) - okuOccupied(lot);
export const hasOku = (lot) => okuBays(lot) > 0;

const LABELS = {
  en: {
    mode: 'Accessible-bay mode',
    modeDesc: 'Show only car parks with OKU (accessible) bays, with their own count.',
    okuFree: '{n} of {total} OKU bays free',
    okuNoneFree: 'All {total} OKU bays taken',
    reserveOku: 'Reserve OKU bay',
    reserveRegular: 'Reserve regular space',
    okuFull: 'All OKU bays here are taken. Please choose another car park.',
    okuTag: 'OKU bay',
    noOkuLots: 'No car parks with OKU bays match.',
    okuNote: 'OKU bays are for vehicles with a valid OKU sticker.',
    confirmOku: 'Reserve an OKU bay here?',
    reservedOkuSpeech: 'OKU bay at {lot} reserved. You have {min} minutes to arrive.',
  },
  ms: {
    mode: 'Mod petak OKU',
    modeDesc: 'Tunjuk tempat letak kereta yang ada petak OKU sahaja, dengan kiraan tersendiri.',
    okuFree: '{n} daripada {total} petak OKU kosong',
    okuNoneFree: 'Semua {total} petak OKU penuh',
    reserveOku: 'Tempah petak OKU',
    reserveRegular: 'Tempah ruang biasa',
    okuFull: 'Semua petak OKU di sini penuh. Sila pilih tempat lain.',
    okuTag: 'Petak OKU',
    noOkuLots: 'Tiada tempat letak kereta dengan petak OKU yang sepadan.',
    okuNote: 'Petak OKU untuk kenderaan dengan pelekat OKU yang sah.',
    confirmOku: 'Tempah petak OKU di sini?',
    reservedOkuSpeech: 'Petak OKU di {lot} telah ditempah. Anda ada {min} minit untuk tiba.',
  },
};

export function okuText(lang, key, params = {}) {
  const table = LABELS[lang] || LABELS.en;
  let text = table[key] ?? LABELS.en[key] ?? key;
  Object.keys(params).forEach((k) => {
    text = text.split(`{${k}}`).join(String(params[k]));
  });
  return text;
}

// "1 of 2 OKU bays free" / "All 2 OKU bays taken"
export function okuStatus(lang, lot) {
  const free = freeOku(lot);
  return free > 0
    ? okuText(lang, 'okuFree', { n: free, total: okuBays(lot) })
    : okuText(lang, 'okuNoneFree', { total: okuBays(lot) });
}
