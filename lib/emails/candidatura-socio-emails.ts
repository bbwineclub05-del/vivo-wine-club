import { emailShell, heading, para, divider, ctaButton } from '@/lib/email-shell';
import { emailLocale, type EmailLocale } from '@/lib/emails/membership-emails';
import { ageOn } from '@/lib/membership';

/**
 * Le mail della candidatura a socio.
 *
 * Tre, perche' il percorso ha tre momenti e ognuno ha un lettore
 * diverso.
 *
 * La **ricevuta** va a chi si e' appena candidato. Serve a dire che il
 * modulo e' arrivato e che non ci sono altri passaggi da fare: senza,
 * una persona che ha scritto duecento caratteri di motivazione resta
 * davanti a una pagina bianca a chiedersi se ha funzionato.
 *
 * L'**accettata** va a chi e' stato preso e deve ancora pagare la
 * quota. Non la manda il sito: la manda un pulsante che abbiamo
 * premuto noi, e porta un solo collegamento, quello del pagamento.
 * Durante il periodo gratuito non parte affatto, perche' non c'e'
 * niente da pagare: in quel caso la tessera arriva diretta.
 *
 * L'**avviso** arriva a noi, in italiano, con le due risposte per
 * esteso. E' quella che permette di decidere dalla casella di posta
 * senza aprire l'area riservata.
 *
 * Nessuna delle tre promette tempi: scriviamo quando abbiamo letto, e
 * una data inventata e' una data che si manca.
 */

/** Il profilo, lo stesso che sta nel piede del sito. */
const INSTAGRAM = 'https://www.instagram.com/vivo.wineclub/';

export interface DatiCandidaturaSocio {
  name?: string | null;
  email: string;
  phone?: string | null;
  city?: string | null;
  date_of_birth?: string | null;
  source?: string | null;
  motivation?: string | null;
  experience?: string | null;
  locale?: string | null;
}

/* ── I testi ──────────────────────────────────────────────────────── */

const COPY: Record<EmailLocale, {
  ciao: (n: string) => string;
  ricevutaOggetto: string;
  ricevutaTitolo: string;
  ricevutaArrivata: string;
  ricevutaPerche: string;
  ricevutaPoi: string;
  intanto: string;
  instagramCta: string;
  accettataOggetto: string;
  accettataTitolo: string;
  accettataDentro: string;
  accettataQuota: (prezzo: string) => string;
  accettataCta: string;
  accettataLink: string;
  firma: string;
  rispondi: string;
}> = {
  it: {
    ciao: (n) => (n ? `Ciao ${n},` : 'Ciao,'),

    ricevutaOggetto: 'La tua candidatura al club | Vivo Wine Club',
    ricevutaTitolo: 'Candidatura ricevuta',
    ricevutaArrivata: 'la tua candidatura è arrivata, e da qui non devi fare altro.',
    ricevutaPerche:
      'Leggiamo ogni richiesta, una per una: quello che hai scritto lo leggiamo noi, non un '
      + 'sistema. Cerchiamo persone a cui il vino interessa davvero, e il club cresce con loro.',
    ricevutaPoi:
      'Quando abbiamo deciso ti scriviamo a questo indirizzo, con tutto quello che serve per '
      + 'entrare. Non ci sono altri moduli dopo questo.',
    intanto:
      'Nel frattempo ci trovi su Instagram, ed è lì che si capisce meglio cosa '
      + 'facciamo che in qualsiasi mail.',
    instagramCta: 'Seguici su Instagram',

    accettataOggetto: 'Sei dentro: resta la quota | Vivo Wine Club',
    accettataTitolo: 'Candidatura accettata',
    accettataDentro: 'ci siamo: la tua candidatura è stata accettata.',
    accettataQuota: (prezzo) =>
      `Resta la quota annuale, ${prezzo}. Si paga una volta e copre l’anno solare: appena `
      + 'arriva il pagamento ti mandiamo il numero di tessera e le istruzioni per entrare '
      + 'nell’area socio.',
    accettataCta: 'Paga la quota',
    accettataLink:
      'Il collegamento resta valido: se adesso non è il momento, lo apri quando vuoi.',

    firma: 'A presto.<br />Il team VIVO',
    rispondi: 'A questa mail puoi rispondere: la leggiamo noi.',
  },

  en: {
    ciao: (n) => (n ? `Hi ${n},` : 'Hi,'),

    ricevutaOggetto: 'Your application to the club | Vivo Wine Club',
    ricevutaTitolo: 'Application received',
    ricevutaArrivata: 'your application reached us, and there is nothing else for you to do.',
    ricevutaPerche:
      'We read every request, one by one: what you wrote is read by us, not by a system. We are '
      + 'looking for people who genuinely care about wine, and the club grows with them.',
    ricevutaPoi:
      'Once we have decided we write to this address, with everything you need to come in. There '
      + 'are no further forms after this one.',
    intanto:
      'In the meantime you’ll find us on Instagram, and that says more about what we do '
      + 'than any email could.',
    instagramCta: 'Follow us on Instagram',

    accettataOggetto: 'You’re in: the annual fee is left | Vivo Wine Club',
    accettataTitolo: 'Application accepted',
    accettataDentro: 'here we are: your application has been accepted.',
    accettataQuota: (prezzo) =>
      `What is left is the annual fee, ${prezzo}. One payment, covering the calendar year: as `
      + 'soon as it comes through we send you your membership number and how to reach the '
      + 'members’ area.',
    accettataCta: 'Pay the fee',
    accettataLink: 'The link stays valid: if now is not the moment, open it whenever you like.',

    firma: 'Talk soon.<br />The VIVO team',
    rispondi: 'You can reply to this email. We read them.',
  },

  fr: {
    ciao: (n) => (n ? `Salut ${n},` : 'Salut,'),

    ricevutaOggetto: 'Ta candidature au club | Vivo Wine Club',
    ricevutaTitolo: 'Candidature reçue',
    ricevutaArrivata: 'ta candidature nous est bien arrivée, et tu n’as rien d’autre à faire.',
    ricevutaPerche:
      'On lit chaque demande, une par une : ce que tu as écrit, c’est nous qui le lisons, '
      + 'pas un système. On cherche des gens qui aiment vraiment le vin, et le club grandit '
      + 'avec eux.',
    ricevutaPoi:
      'Une fois notre décision prise, on t’écrit à cette adresse avec tout ce '
      + 'qu’il faut pour entrer. Il n’y a aucun autre formulaire après celui-ci.',
    intanto:
      'En attendant, on est sur Instagram, et ça explique mieux ce qu’on fait que '
      + 'n’importe quel e-mail.',
    instagramCta: 'Suis-nous sur Instagram',

    accettataOggetto: 'Tu es pris : reste la cotisation | Vivo Wine Club',
    accettataTitolo: 'Candidature acceptée',
    accettataDentro: 'c’est bon : ta candidature a été acceptée.',
    accettataQuota: (prezzo) =>
      `Il reste la cotisation annuelle, ${prezzo}. Un seul paiement, pour l’année `
      + 'civile : dès qu’il arrive, on t’envoie ton numéro de carte et la '
      + 'manière d’accéder à l’espace membre.',
    accettataCta: 'Payer la cotisation',
    accettataLink:
      'Le lien reste valable : si ce n’est pas le moment, tu l’ouvriras plus tard.',

    firma: 'À très vite.<br />L’équipe VIVO',
    rispondi: 'Tu peux répondre à cet e-mail : c’est nous qui le lisons.',
  },
};

function nomeDi(d: DatiCandidaturaSocio) {
  return (d.name ?? '').trim().split(' ')[0] ?? '';
}

function eur(cents: number) {
  return `${Math.floor(cents / 100)}${cents % 100 ? ',' + String(cents % 100).padStart(2, '0') : ''} €`;
}

/* ── La ricevuta, a chi si e' candidato ───────────────────────────── */

export function candidaturaSocioRicevuta(
  d: DatiCandidaturaSocio,
): { subject: string; html: string } {
  const t = COPY[emailLocale(d.locale)];

  return {
    subject: t.ricevutaOggetto,
    html: emailShell(
      [
        heading(t.ricevutaTitolo),
        para(`${t.ciao(nomeDi(d))} ${t.ricevutaArrivata}`),
        para(t.ricevutaPerche),
        para(t.ricevutaPoi),
        divider(),
        para(t.intanto),
        // Il collegamento al profilo, come pulsante: nella mail della
        // ricevuta non c'e' nient'altro da fare, e l'attesa di una
        // risposta e' il momento buono per farsi conoscere.
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:20px 0 4px;"><tr><td align="center">${ctaButton(
          t.instagramCta,
          INSTAGRAM,
          'secondary',
        )}</td></tr></table>`,
        para(t.firma, 'font-size:13px;color:#7a4a4a;'),
        para(t.rispondi, 'font-size:13px;color:#7a4a4a;'),
      ].join(''),
    ),
  };
}

/* ── L'accettazione, con la quota da pagare ───────────────────────── */

/**
 * Il collegamento al pagamento.
 *
 * Porta a una pagina del sito, non a una sessione di Stripe: una
 * sessione scade dopo poche ore, e una mail si legge quando capita.
 * La pagina apre il pagamento nel momento in cui la persona clicca.
 */
export function linkPagamentoQuota(email: string): string {
  /* Il dominio si puo' sovrascrivere solo da variabile d'ambiente, e
     serve a provare il percorso in locale prima di mandarlo a
     qualcuno: senza, la mail di prova porterebbe sul sito vero, dove
     il codice nuovo ancora non c'e'. In produzione la variabile non
     esiste e vale vivowineclub.com. */
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vivowineclub.com';
  return `${base}/membership/attiva?e=${encodeURIComponent(email)}`;
}

export function candidaturaSocioAccettata(
  d: DatiCandidaturaSocio,
  quotaCents: number,
): { subject: string; html: string } {
  const t = COPY[emailLocale(d.locale)];

  return {
    subject: t.accettataOggetto,
    html: emailShell(
      [
        heading(t.accettataTitolo),
        para(`${t.ciao(nomeDi(d))} ${t.accettataDentro}`),
        para(t.accettataQuota(eur(quotaCents))),
        // Il pulsante vuole aria sopra: attaccato al paragrafo
        // sembra parte della frase invece di una cosa da premere.
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:28px 0 8px;"><tr><td align="center">${ctaButton(
          t.accettataCta,
          linkPagamentoQuota(d.email),
        )}</td></tr></table>`,
        para(t.accettataLink, 'font-size:13px;color:#7a4a4a;'),
        divider(),
        para(t.firma, 'font-size:13px;color:#7a4a4a;'),
        para(t.rispondi, 'font-size:13px;color:#7a4a4a;'),
      ].join(''),
    ),
  };
}

/* ── L'avviso a noi ───────────────────────────────────────────────── */

function riga(label: string, valore: string | null | undefined) {
  if (!valore) return '';
  return `
<tr>
  <td style="padding:9px 12px;font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#7a4a4a;width:140px;white-space:nowrap;vertical-align:top;" class="em-label">${label}</td>
  <td style="padding:9px 12px;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#1a0505;border-bottom:1px solid #f5eded;white-space:pre-wrap;">${valore}</td>
</tr>`;
}

export function avvisoCandidaturaSocio(
  d: DatiCandidaturaSocio,
): { subject: string; html: string } {
  const chi = (d.name ?? '').trim() || d.email;
  const eta = d.date_of_birth ? `${ageOn(d.date_of_birth)} anni` : null;

  const corpo = `
${heading('Nuova candidatura a socio')}
${para(`<strong>${chi}</strong> vuole entrare nel club.`)}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;border:1px solid #eddada;border-radius:4px;overflow:hidden;margin-top:20px;">
  ${riga('Nome', d.name)}
  ${riga('Email', d.email)}
  ${riga('Telefono', d.phone)}
  ${riga('Città', d.city)}
  ${riga('Età', eta)}
  ${riga('Come ci ha trovati', d.source)}
  ${riga('Lingua', d.locale)}
  ${riga('Perché VIVO', d.motivation)}
  ${riga('Rapporto con il vino', d.experience)}
</table>
${para(
  'La trovi in area riservata, sotto Membership, nella scheda Richieste: da lì si accetta o si mette da parte.',
  'font-size:13px;color:#7a4a4a;',
)}`;

  return { subject: `Candidatura a socio: ${chi}`, html: emailShell(corpo) };
}
