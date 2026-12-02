/**
 * I prefissi internazionali, per il campo del telefono.
 *
 * Senza una tendina la gente scrive il numero come lo direbbe a un
 * amico, cioe' senza prefisso: `333 1234567`. Finche' resta in
 * rubrica va bene, ma WhatsApp vuole il Paese, e un numero francese
 * scritto `06 12 34 56 78` non si puo' nemmeno indovinare: potrebbe
 * essere un fisso italiano.
 *
 * L'elenco non e' il mondo intero: prima i Paesi dove il club vive,
 * poi quelli da cui e' plausibile che arrivi qualcuno. Una tendina di
 * duecento voci si scorre invece di sceglierla.
 */

export interface Prefisso {
  /** Due lettere, da cui si ricava la bandiera. */
  iso: string;
  /** Con il piu' davanti: e' quello che finisce dentro al numero. */
  prefisso: string;
  nome: string;
}

/** La bandiera da due lettere: 🇮🇹 non e' un carattere, sono due. */
export function bandiera(iso: string): string {
  return String.fromCodePoint(
    ...iso.toUpperCase().split('').map((c) => 127397 + c.charCodeAt(0)),
  );
}

/* In cima i nostri, poi il resto in ordine. Chi si iscrive e' italiano
   o francese nove volte su dieci: farglieli cercare in mezzo
   all'alfabeto e' una scortesia gratuita. */
export const PREFISSI: Prefisso[] = [
  { iso: 'IT', prefisso: '+39', nome: 'Italia' },
  { iso: 'FR', prefisso: '+33', nome: 'Francia' },
  { iso: 'CH', prefisso: '+41', nome: 'Svizzera' },
  { iso: 'ES', prefisso: '+34', nome: 'Spagna' },
  { iso: 'DE', prefisso: '+49', nome: 'Germania' },
  { iso: 'GB', prefisso: '+44', nome: 'Regno Unito' },
  { iso: 'BE', prefisso: '+32', nome: 'Belgio' },
  { iso: 'NL', prefisso: '+31', nome: 'Paesi Bassi' },
  { iso: 'AT', prefisso: '+43', nome: 'Austria' },
  { iso: 'PT', prefisso: '+351', nome: 'Portogallo' },
  { iso: 'US', prefisso: '+1', nome: 'Stati Uniti / Canada' },
  { iso: 'AL', prefisso: '+355', nome: 'Albania' },
  { iso: 'AR', prefisso: '+54', nome: 'Argentina' },
  { iso: 'AU', prefisso: '+61', nome: 'Australia' },
  { iso: 'BR', prefisso: '+55', nome: 'Brasile' },
  { iso: 'BG', prefisso: '+359', nome: 'Bulgaria' },
  { iso: 'CZ', prefisso: '+420', nome: 'Cechia' },
  { iso: 'CN', prefisso: '+86', nome: 'Cina' },
  { iso: 'CY', prefisso: '+357', nome: 'Cipro' },
  { iso: 'HR', prefisso: '+385', nome: 'Croazia' },
  { iso: 'DK', prefisso: '+45', nome: 'Danimarca' },
  { iso: 'EE', prefisso: '+372', nome: 'Estonia' },
  { iso: 'FI', prefisso: '+358', nome: 'Finlandia' },
  { iso: 'JP', prefisso: '+81', nome: 'Giappone' },
  { iso: 'GR', prefisso: '+30', nome: 'Grecia' },
  { iso: 'IE', prefisso: '+353', nome: 'Irlanda' },
  { iso: 'IL', prefisso: '+972', nome: 'Israele' },
  { iso: 'LV', prefisso: '+371', nome: 'Lettonia' },
  { iso: 'LT', prefisso: '+370', nome: 'Lituania' },
  { iso: 'LU', prefisso: '+352', nome: 'Lussemburgo' },
  { iso: 'MT', prefisso: '+356', nome: 'Malta' },
  { iso: 'MA', prefisso: '+212', nome: 'Marocco' },
  { iso: 'MX', prefisso: '+52', nome: 'Messico' },
  { iso: 'MC', prefisso: '+377', nome: 'Monaco' },
  { iso: 'NO', prefisso: '+47', nome: 'Norvegia' },
  { iso: 'PL', prefisso: '+48', nome: 'Polonia' },
  { iso: 'RO', prefisso: '+40', nome: 'Romania' },
  { iso: 'RS', prefisso: '+381', nome: 'Serbia' },
  { iso: 'SK', prefisso: '+421', nome: 'Slovacchia' },
  { iso: 'SI', prefisso: '+386', nome: 'Slovenia' },
  { iso: 'SE', prefisso: '+46', nome: 'Svezia' },
  { iso: 'TN', prefisso: '+216', nome: 'Tunisia' },
  { iso: 'TR', prefisso: '+90', nome: 'Turchia' },
  { iso: 'HU', prefisso: '+36', nome: 'Ungheria' },
];

/** Il Paese proposto, in base alla lingua in cui si sta leggendo. */
export function prefissoPerLingua(locale: string | null | undefined): Prefisso {
  if (locale === 'fr') return PREFISSI.find((p) => p.iso === 'FR')!;
  return PREFISSI[0]; // Italia: e' il Paese di casa del club
}

/**
 * Spacca un numero gia' scritto in prefisso e resto.
 *
 * Si prova il prefisso piu' lungo per primo, altrimenti `+3` si
 * mangerebbe l'inizio di `+39`. Se il numero arriva senza il piu'
 * resta tutto nella parte locale: era cosi' che lo aveva scritto la
 * persona, e non tocca a noi decidere da dove viene.
 */
export function dividiNumero(
  valore: string | null | undefined,
  predefinito: Prefisso,
): { prefisso: Prefisso; locale: string } {
  const v = (valore ?? '').trim();
  if (!v) return { prefisso: predefinito, locale: '' };

  if (v.startsWith('+')) {
    const ordinati = [...PREFISSI].sort((a, b) => b.prefisso.length - a.prefisso.length);
    const trovato = ordinati.find((p) => v.startsWith(p.prefisso));
    if (trovato) {
      return { prefisso: trovato, locale: v.slice(trovato.prefisso.length).trim() };
    }
  }
  return { prefisso: predefinito, locale: v };
}

/**
 * Rimette insieme le due parti.
 *
 * Parte locale vuota vuol dire campo vuoto, non `+39`: altrimenti un
 * modulo appena aperto risulterebbe gia' compilato, e i controlli che
 * chiedono "c'e' un numero?" risponderebbero di si'.
 */
export function componiNumero(prefisso: Prefisso, locale: string): string {
  const n = locale.trim();
  return n ? `${prefisso.prefisso} ${n}` : '';
}
