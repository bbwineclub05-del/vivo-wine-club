import { NextResponse } from 'next/server';
import { emailLocale, type EmailLocale } from '@/lib/emails/membership-emails';
import Stripe from 'stripe';
import { Resend } from 'resend';
import { dbEventToEventData, type EventData, type DbEvent } from '@/lib/events';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { generateTicketPdf } from '@/lib/ticket-pdf';
import { emailShell, heading, para, ctaButton, divider } from '@/lib/email-shell';
import { getClientIp, PRIVACY_POLICY_VERSION, TERMS_OF_SERVICE_VERSION } from '@/lib/consent';
import { NON_SOCIO, socioInRegola } from '@/lib/soci';
import { contoPerEmail } from '@/lib/sconto-socio';
import { euroInCentesimi } from '@/lib/prezzo-evento';
import { mandaModello, MODELLI } from '@/lib/whatsapp';

/** Resolve event by slug from Supabase */
async function resolveEvent(slug: string): Promise<EventData | undefined> {
  try {
    const supabase = getSupabaseAdmin();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase as any)
      .from('events')
      .select('*')
      .eq('slug', slug)
      .single();
    if (data) return dbEventToEventData(data as DbEvent);
  } catch {/* fall through */}
  return undefined;
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2026-04-22.dahlia',
});

const resend = new Resend(process.env.RESEND_API_KEY!);

interface Body {
  slug:        string;
  qty:         number;
  firstName:   string;
  lastName:    string;
  email:       string;
  phone:       string;
  partnerCode?: string;
  upsellItems?: { configId: string; title: string; price: number }[];
  consentPrivacyTerms?: boolean;
  consentMarketing?:    boolean;
  consentPhotoVideo?:   boolean;
  /** La lingua del sito al momento dell'acquisto. */
  locale?:              string;
}

interface ConsentParams {
  consentPrivacyAcceptedAt:   string;
  consentPrivacyVersion:      string;
  consentTermsAcceptedAt:     string;
  consentTermsVersion:        string;
  consentMarketing:           boolean;
  consentMarketingAcceptedAt: string | null;
  consentPhotoVideo:          boolean;
  consentIp:                  string | null;
}

// ── Email helpers ─────────────────────────────────────────────────────────────

/**
 * Il biglietto, nella lingua di chi l'ha comprato.
 *
 * Era solo in inglese, anche per chi aveva comprato navigando il sito
 * in italiano. La lingua arriva dal modulo e, per gli eventi a
 * pagamento, torna dai dati della sessione di Stripe: e' l'unico modo
 * di saperla, perche' la mail la manda il server quando il browser e'
 * ancora sulla pagina di Stripe.
 *
 * L'avviso a noi resta in inglese come era: lo leggiamo noi.
 */
const TICKET_COPY: Record<EmailLocale, {
  oggetto: (titolo: string, molti: boolean) => string;
  titolo: (nome: string) => string;
  sottotitolo: (titolo: string, molti: boolean) => string;
  allegati: (qty: number) => string;
  evento: string;
  data: string;
  luogo: string;
  biglietti: string;
  totale: string;
  gratuito: string;
  ordine: string;
}> = {
  it: {
    oggetto: (titolo, molti) => `${molti ? 'I tuoi biglietti' : 'Il tuo biglietto'} per ${titolo} | Vivo Wine Club`,
    titolo: (nome) => `Ci sei, ${nome}!`,
    sottotitolo: (titolo, molti) =>
      molti ? `I tuoi biglietti per ${titolo} sono confermati.` : `Il tuo biglietto per ${titolo} è confermato.`,
    allegati: (qty) => qty > 1
      ? `Trovi i ${qty} biglietti in PDF allegati a questa mail.`
      : 'Trovi il biglietto in PDF allegato a questa mail.',
    evento: 'Evento',
    data: 'Data',
    luogo: 'Dove',
    biglietti: 'Biglietti',
    totale: 'Totale',
    gratuito: 'Gratuito',
    ordine: 'Numero d’ordine',
  },
  en: {
    oggetto: (titolo, molti) => `Your ticket${molti ? 's' : ''} for ${titolo} | Vivo Wine Club`,
    titolo: (nome) => `You're in, ${nome}!`,
    sottotitolo: (titolo, molti) =>
      `Your ticket${molti ? 's' : ''} for ${titolo} ${molti ? 'are' : 'is'} confirmed.`,
    allegati: (qty) => qty > 1
      ? `Find your ${qty} ticket PDFs attached to this email.`
      : 'Find your ticket PDF attached to this email.',
    evento: 'Event',
    data: 'Date',
    luogo: 'Location',
    biglietti: 'Tickets',
    totale: 'Total',
    gratuito: 'Free',
    ordine: 'Order ID',
  },
  fr: {
    oggetto: (titolo, molti) => `${molti ? 'Tes billets' : 'Ton billet'} pour ${titolo} | Vivo Wine Club`,
    titolo: (nome) => `Tu y es, ${nome} !`,
    sottotitolo: (titolo, molti) =>
      molti ? `Tes billets pour ${titolo} sont confirmés.` : `Ton billet pour ${titolo} est confirmé.`,
    allegati: (qty) => qty > 1
      ? `Tu trouveras tes ${qty} billets en PDF joints à cet e-mail.`
      : 'Tu trouveras ton billet en PDF joint à cet e-mail.',
    evento: 'Événement',
    data: 'Date',
    luogo: 'Lieu',
    biglietti: 'Billets',
    totale: 'Total',
    gratuito: 'Gratuit',
    ordine: 'Numéro de commande',
  },
};


function buyerEmailHtml(params: {
  firstName: string;
  event: EventData;
  qty: number;
  total: number;
  orderId: string;
  locale?: string | null;
}): string {
  const { firstName, event, qty, total, orderId } = params;
  const t = TICKET_COPY[emailLocale(params.locale)];
  const eventDate  = `${event.month} ${event.day}, ${event.year}`;
  const totalLabel = total === 0 ? t.gratuito : `&euro;${total.toFixed(2)}`;

  const detailRows = [
    [t.evento,    event.title,        'font-weight:700;'],
    [t.data,      eventDate,          ''],
    [t.luogo,     event.locationFull, ''],
    [t.biglietti, String(qty),        ''],
  ].map(([label, value, extra]) => `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #f0e4e4;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#7a4a4a;" class="em-p">${label}</td>
      <td style="padding:10px 0;border-bottom:1px solid #f0e4e4;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#1a0505;text-align:right;${extra}" class="em-p">${value}</td>
    </tr>`).join('');

  const body = `
${heading(t.titolo(firstName), t.sottotitolo(event.title, qty > 1))}
${para(t.allegati(qty), 'text-align:center;')}
${divider()}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom:20px;">
  ${detailRows}
  <tr>
    <td style="padding:14px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#7a4a4a;" class="em-p">${t.totale}</td>
    <td style="padding:14px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;color:#731515;text-align:right;">${totalLabel}</td>
  </tr>
</table>
${divider('8px 0 0')}
<p style="margin:12px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#7a4a4a;text-align:center;line-height:1.6;" class="em-muted">${t.ordine}: ${orderId}</p>`;

  return emailShell(body);
}

function adminEmailHtml(params: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  event: EventData;
  qty: number;
  total: number;
  orderId: string;
}): string {
  const { firstName, lastName, email, phone, event, qty, total, orderId } = params;
  const eventDate = `${event.month} ${event.day}, ${event.year}`;

  const rows = [
    ['Order ID', `<span style="font-family:monospace;">${orderId}</span>`],
    ['Event',    `<strong>${event.title}</strong>`],
    ['Date',     eventDate],
    ['Location', event.locationFull],
    ['Buyer',    `${firstName} ${lastName}`],
    ['Email',    email],
    ['Phone',    phone],
    ['Tickets',  String(qty)],
    ['Total',    `<strong style="color:#731515;">&euro;${total.toFixed(2)}</strong>`],
  ].map(([k, v], i) => `
    <tr class="${i % 2 === 0 ? 'em-row-even' : ''}">
      <td style="padding:9px 12px;font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#7a4a4a;width:110px;white-space:nowrap;" class="em-label">${k}</td>
      <td style="padding:9px 12px;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#1a0505;border-bottom:1px solid #f5eded;">${v}</td>
    </tr>`).join('');

  const body = `
<h2 style="margin:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:400;color:#1a0505;" class="em-h1">New ticket order: ${event.title}</h2>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;border:1px solid #eddada;border-radius:4px;overflow:hidden;">
  ${rows}
</table>`;
  return emailShell(body);
}

// ── Customer CRM upsert ───────────────────────────────────────────────────────

async function upsertCustomer({
  email,
  name,
  eventSlug,
}: {
  email:     string;
  name:      string;
  eventSlug: string;
}) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db  = getSupabaseAdmin() as any;
    const now = new Date().toISOString();

    const { data: existing } = await db
      .from('customers')
      .select('id, events, total_events')
      .eq('email', email)
      .maybeSingle();

    if (existing) {
      const existingEvents: string[] = existing.events ?? [];
      const hasEvent = existingEvents.includes(eventSlug);
      await db.from('customers').update({
        name,
        last_purchase_at: now,
        ...(hasEvent ? {} : {
          total_events: (existing.total_events as number) + 1,
          events:       [...existingEvents, eventSlug],
        }),
      }).eq('id', existing.id);
    } else {
      await db.from('customers').insert({
        email,
        name,
        first_purchase_at: now,
        last_purchase_at:  now,
        total_events:      1,
        events:            [eventSlug],
      });
    }
  } catch (err) {
    console.error('[upsertCustomer] error:', err);
  }
}

// ── "VIVO x LA Macchia" CRM category auto-sync ──────────────────────────────────
// One-off hook: every paid lunch ticket for x-oct-2026 also gets mirrored into
// the crm_custom_contacts rubrica, one row per ticket (not per person) — a
// buyer with qty=2 shows up as two rows, since each is a distinct seat sold.
// Dedup key is source_ticket_id (= the individual tickets.order_id), enforced
// by a unique constraint, so a repeated /checkout/confirm call never creates
// duplicate rows.
const MACCHIA_EVENT_SLUG    = 'x-oct-2026';
const MACCHIA_CATEGORY_NAME = 'VIVO x LA Macchia';

async function syncMacchiaContacts({
  ticketIds,
  firstName,
  lastName,
  email,
  phone,
  orderId,
}: {
  ticketIds: string[];
  firstName: string;
  lastName:  string;
  email:     string;
  phone:     string;
  orderId:   string;
}) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = getSupabaseAdmin() as any;

    const { data: category, error: catErr } = await db
      .from('crm_custom_categories')
      .select('id')
      .eq('name', MACCHIA_CATEGORY_NAME)
      .maybeSingle();

    if (catErr) {
      console.error('[syncMacchiaContacts] category lookup error:', catErr);
      return;
    }
    if (!category) {
      console.error(`[syncMacchiaContacts] category "${MACCHIA_CATEGORY_NAME}" not found — skipping sync`);
      return;
    }

    const rows = ticketIds.map((tid) => ({
      category_id:      category.id,
      source_ticket_id: tid,
      first_name:       firstName,
      last_name:        lastName,
      email:            email,
      phone:            phone || '',
      notes:            `Auto, biglietto pranzo ${MACCHIA_EVENT_SLUG} (order ${orderId})`,
    }));

    const { error: insertErr } = await db
      .from('crm_custom_contacts')
      .upsert(rows, { onConflict: 'source_ticket_id', ignoreDuplicates: true });

    if (insertErr) {
      console.error('[syncMacchiaContacts] upsert error:', insertErr);
    } else {
      console.log(`[syncMacchiaContacts] synced ${rows.length} contact row(s) for order ${orderId}`);
    }
  } catch (err) {
    console.error('[syncMacchiaContacts] error:', err);
  }
}

// ── Main email sender (exported so /confirm can reuse it) ─────────────────────
//
// Operation order matters:
//   1. Upsert ticket to DB   ← must happen first so the record is safe even if
//   2. Upsert CRM customer      PDF generation or email sending fails later
//   3. Generate PDF
//   4. Send buyer email (with PDF attachment)
//   5. Send admin notification
//
// Steps 3-5 are wrapped in a try/catch so that a Resend or pdf-lib error
// cannot prevent the caller from returning a success response — the ticket
// record is already persisted at that point.

/**
 * Quando e dove, scritti per chi legge.
 *
 * Il modello WhatsApp non ha la data: ha una variabile di testo, e
 * questa funzione decide cosa ci va dentro. Un evento di cui si
 * conosce solo il mese non puo' dire un giorno che non c'e'.
 */
function quandoLeggibile(event: EventData, lingua: string): string {
  if (event.dateMonthOnly) return `${event.month} ${event.year}`;
  const giorno = new Date(`${event.date.slice(0, 10)}T12:00:00Z`).toLocaleDateString(lingua, {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
  });
  return event.time ? `${giorno}, ${event.time.slice(0, 5)}` : giorno;
}

export async function sendEventConfirmationEmails(params: {
  orderId:      string;
  event:        EventData;
  firstName:    string;
  lastName:     string;
  email:        string;
  phone:        string;
  qty:          number;
  total:        number;
  partnerCode?: string;
  /** La lingua di chi ha comprato. Se manca, inglese. */
  locale?:      string | null;
  /** Quanti biglietti dell'ordine hanno avuto il prezzo riservato: 0 o 1. */
  bigliettiSocio?: number;
} & ConsentParams) {
  const {
    orderId, event, firstName, lastName, email, phone, qty, total, partnerCode, locale,
    bigliettiSocio = 0,
    consentPrivacyAcceptedAt, consentPrivacyVersion, consentTermsAcceptedAt, consentTermsVersion,
    consentMarketing, consentMarketingAcceptedAt, consentPhotoVideo, consentIp,
  } = params;
  const tag = `[ticket-email order=${orderId} event=${event.slug}]`;

  console.log(`${tag} start — buyer=${email} qty=${qty} total=${total}`);

  // ── 1. Upsert one ticket row per ticket ──────────────────────────────────────
  // Each ticket gets a unique ID: `${orderId}-${n}` (e.g. VWC-...-ABC12-1, -2, …)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = getSupabaseAdmin() as any;
  const ticketIds = Array.from({ length: qty }, (_, i) => `${orderId}-${i + 1}`);
  /* Il primo biglietto dell'ordine porta il segno dello sconto, se
     c'e' stato. Serve al prossimo acquisto: e' cosi' che sappiamo
     che quel socio per questa serata lo sconto l'ha gia' speso. */
  const ticketRows = ticketIds.map((tid, i) => ({
    order_id:       tid,
    qr_code:        tid,
    event_id:       event.slug,
    email:          email,
    member_price_applied: i < bigliettiSocio,
    name:           `${firstName} ${lastName}`,
    phone:          phone || null,
    checked_in:     false,
    payment_status: 'paid',
    partner_code:   partnerCode ?? null,
    // email_sent intentionally omitted — upsert must not overwrite an existing true
    consent_privacy_accepted_at:   consentPrivacyAcceptedAt,
    consent_privacy_version:       consentPrivacyVersion,
    consent_terms_accepted_at:     consentTermsAcceptedAt,
    consent_terms_version:         consentTermsVersion,
    consent_marketing:             consentMarketing,
    consent_marketing_accepted_at: consentMarketingAcceptedAt,
    consent_photo_video:           consentPhotoVideo,
    consent_ip:                    consentIp,
  }));

  const { error: ticketErr } = await db.from('tickets').upsert(ticketRows, { onConflict: 'order_id' });
  if (ticketErr) {
    console.error(`${tag} ticket upsert FAILED:`, JSON.stringify(ticketErr));
  } else {
    console.log(`${tag} ${qty} ticket row(s) upserted OK`);
  }

  // ── 1b. Guard: skip if emails were already sent for this order ────────────────
  // Check the first ticket of this order. If email_sent=true, a previous confirm
  // call already sent the emails — return early so refreshing the success page
  // never triggers a second send.
  const { data: sentCheck } = await db
    .from('tickets')
    .select('email_sent')
    .eq('order_id', `${orderId}-1`)
    .maybeSingle();

  if (sentCheck?.email_sent === true) {
    console.log(`${tag} emails already sent — skipping duplicate send`);
    return;
  }

  // ── 2. Upsert CRM customer ────────────────────────────────────────────────────
  await upsertCustomer({ email, name: `${firstName} ${lastName}`, eventSlug: event.slug });

  // ── 2b. "VIVO x LA Macchia" CRM category auto-sync (this event only) ─────────
  if (event.slug === MACCHIA_EVENT_SLUG) {
    await syncMacchiaContacts({ ticketIds, firstName, lastName, email, phone, orderId });
  }

  // ── 3-5. Generate PDFs + send emails ─────────────────────────────────────────
  // Non-fatal block: if PDF generation or Resend fails, the ticket records are
  // already in the DB. Log the error clearly and return — the caller (free
  // checkout) must still redirect to the success page.
  try {
    // 3. Generate one PDF per ticket
    console.log(`${tag} generating ${qty} PDF(s) — event.description="${event.description}" event.type="${event.type}"`);
    const attachments = await Promise.all(
      ticketIds.map(async (tid, i) => {
        console.log(`${tag} generating PDF ${i + 1}/${qty} for ticket ${tid}`);
        const pdfBytes = await generateTicketPdf({
          event, firstName, lastName, email, total,
          ticketId:     tid,
          ticketNum:    i + 1,
          totalTickets: qty,
        });
        console.log(`${tag} PDF ${i + 1} generated — ${pdfBytes.length} bytes`);
        const filename = qty > 1
          ? `vivo-ticket-${event.slug}-${i + 1}.pdf`
          : `vivo-ticket-${event.slug}.pdf`;
        return { filename, content: Buffer.from(pdfBytes).toString('base64') };
      }),
    );
    console.log(`${tag} ${qty} PDF(s) generated`);

    // 4. Buyer email with all PDF attachments
    console.log(`${tag} sending buyer email to ${email}…`);
    const buyerResult = await resend.emails.send({
      from:     'Vivo Wine Club <noreply@vivowineclub.com>',
      replyTo: 'info@vivowineclub.com',
      to:       email,
      subject:  TICKET_COPY[emailLocale(locale)].oggetto(event.title, qty > 1),
      html:    buyerEmailHtml({ firstName, event, qty, total, orderId, locale }),
      attachments,
    });
    if (buyerResult.error) {
      console.error(`${tag} buyer email FAILED:`, JSON.stringify(buyerResult.error));
    } else {
      console.log(`${tag} buyer email sent — id=${buyerResult.data?.id}`);
    }

    /* 4b. E lo stesso su WhatsApp, a chi ha lasciato il numero.
       Non sostituisce la mail: il biglietto in PDF resta li', e il
       messaggio serve a dire che e' arrivato, con la data e il posto
       sotto gli occhi la sera stessa.
       `mandaModello` non lancia mai: se WhatsApp non e' configurato o
       Meta risponde male, lo scrive nei log e basta. Un biglietto
       pagato non si rompe per una notifica. */
    const lingua = emailLocale(locale);
    await mandaModello({
      a: phone,
      modello: MODELLI.bigliettoConfermato,
      lingua,
      variabili: [
        { nome: 'nome', valore: firstName },
        { nome: 'evento', valore: event.title },
        { nome: 'quando', valore: quandoLeggibile(event, lingua) },
        { nome: 'dove', valore: event.locationFull || event.location },
      ],
      bottoneUrl: event.slug,
      tag: `${tag} whatsapp`,
    });

    // 5. Admin notification (best-effort, no attachment)
    console.log(`${tag} sending admin notification…`);
    const adminResult = await resend.emails.send({
      from:    'Vivo Wine Club <noreply@vivowineclub.com>',
      to:      'info@vivowineclub.com',
      subject: `New ticket: ${event.title} (${qty} ticket${qty > 1 ? 's' : ''})`,

      html:    adminEmailHtml({ firstName, lastName, email, phone, event, qty, total, orderId }),
    });
    if (adminResult.error) {
      console.error(`${tag} admin email FAILED:`, JSON.stringify(adminResult.error));
    } else {
      console.log(`${tag} admin email sent — id=${adminResult.data?.id}`);
    }

    // Mark all tickets in this order so a second confirm call is a no-op
    await db
      .from('tickets')
      .update({ email_sent: true })
      .like('order_id', `${orderId}-%`);
    console.log(`${tag} email_sent=true set on all order tickets`);

  } catch (emailErr) {
    // Catch any unexpected error (pdf-lib, network, Resend SDK) so the caller
    // is NOT blocked from completing the checkout redirect.
    console.error(`${tag} PDF/email error (ticket is in DB — user can still be checked in):`, emailErr);
  }

  console.log(`${tag} done`);
}

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  try {
  const body: Body = await request.json();
  const { slug, qty, firstName, lastName, email, phone, partnerCode, upsellItems: rawUpsellItems } = body;
  const consentPrivacyTerms = body.consentPrivacyTerms === true;
  const consentMarketing    = body.consentMarketing === true;
  const consentPhotoVideo   = body.consentPhotoVideo === true;

  if (!slug || !qty || !firstName || !lastName || !email || !phone) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }
  // Privacy Policy + Terms of Service consent is REQUIRED — reject if not explicitly true
  if (!consentPrivacyTerms) {
    return NextResponse.json({ error: 'Consent to the Privacy Policy and Terms of Service is required.' }, { status: 400 });
  }

  const consentNow = new Date().toISOString();
  const consentIp  = getClientIp(request);

  const event = await resolveEvent(slug);
  if (!event)                  return NextResponse.json({ error: 'Event not found' },       { status: 404 });
  if (event.status !== 'open') return NextResponse.json({ error: 'Event not available' },   { status: 400 });
  if (qty < 1 || qty > 10)     return NextResponse.json({ error: 'Invalid ticket count' },  { status: 400 });

  // Riservato ai soci: qui, e non nel browser. La pagina lo chiede
  // prima per cortesia, ma è questa riga a decidere — chi arriva
  // dritto alla rotta con una chiamata sua trova lo stesso muro.
  if (event.membersOnly) {
    const socio = await socioInRegola(getSupabaseAdmin(), email);
    if (!socio) {
      return NextResponse.json({ error: NON_SOCIO.it, membersOnly: true }, { status: 403 });
    }
  }

  /* Il prezzo lo rifa' il server, sempre, con la stessa funzione che
     il modulo ha usato per mostrarlo. Quello che arriva dal browser
     e' una richiesta, non un importo: chi vuole puo' scrivere quello
     che gli pare nei dati che manda. */
  const { data: prezzi } = await (getSupabaseAdmin() as unknown as {
    from: (t: string) => {
      select: (c: string) => { eq: (k: string, v: string) => { maybeSingle: () => Promise<{ data: { member_price: number | null } | null }> } };
    };
  }).from('events').select('member_price').eq('slug', slug).maybeSingle();

  const conto = await contoPerEmail({
    db: getSupabaseAdmin(),
    slug,
    email,
    qty,
    prezzoCents: Math.round(event.price * 100),
    prezzoSocioCents: euroInCentesimi(prezzi?.member_price ?? null),
  });

  const total       = conto.totaleCents / 100;
  const upsellItems = rawUpsellItems ?? [];
  const upsellTotal = upsellItems.reduce((sum, item) => sum + (item.price ?? 0), 0);
  const grandTotal  = total + upsellTotal;
  const orderId     = `VWC-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

  // Free event (and no upsell) — skip Stripe, save ticket + send PDF confirmation immediately.
  // sendEventConfirmationEmails upserts the ticket first, then sends the email.
  // Even if the email step fails internally, the ticket is in the DB and the
  // user is redirected to the success page. The error is logged server-side.
  if (grandTotal === 0) {
    await sendEventConfirmationEmails({
      orderId, event, firstName, lastName, email, phone, qty, total, partnerCode,
      bigliettiSocio: conto.bigliettiSocio,
      locale: body.locale ?? null,
      consentPrivacyAcceptedAt:   consentNow,
      consentPrivacyVersion:      PRIVACY_POLICY_VERSION,
      consentTermsAcceptedAt:     consentNow,
      consentTermsVersion:        TERMS_OF_SERVICE_VERSION,
      consentMarketing,
      consentMarketingAcceptedAt: consentMarketing ? consentNow : null,
      consentPhotoVideo,
      consentIp,
    });


    return NextResponse.json({ url: `/checkout/success?order_id=${encodeURIComponent(orderId)}&email=${encodeURIComponent(email)}&slug=${encodeURIComponent(slug)}` });
  }

  // Stripe session; confirmation emails sent in /api/checkout/confirm
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const lineItems: any[] = [];

  const descrizioneEvento = `${event.month} ${event.day}, ${event.year} · ${event.locationFull}`;

  /* Due righe quando lo sconto socio si applica: una al prezzo
     riservato e le altre a prezzo pieno. Separate e non mediate,
     cosi' chi guarda la ricevuta di Stripe vede perche' ha pagato
     quella cifra. */
  if (conto.bigliettiSocio > 0) {
    lineItems.push({
      quantity: conto.bigliettiSocio,
      price_data: {
        currency:    'eur',
        unit_amount: Math.round((conto.totaleCents - Math.round(event.price * 100) * (qty - conto.bigliettiSocio))),
        product_data: { name: `${event.title} · socio`, description: descrizioneEvento },
      },
    });
  }
  if (qty - conto.bigliettiSocio > 0 && event.price > 0) {
    lineItems.push({
      quantity: qty - conto.bigliettiSocio,
      price_data: {
        currency:     'eur',
        unit_amount:  Math.round(event.price * 100),
        product_data: { name: event.title, description: descrizioneEvento },
      },
    });
  }

  for (const item of upsellItems) {
    if (item.price > 0) {
      lineItems.push({
        quantity: 1,
        price_data: {
          currency:     'eur',
          unit_amount:  Math.round(item.price * 100),
          product_data: { name: item.title, description: 'Aggiunto come upsell' },
        },
      });
    }
  }

  const session = await stripe.checkout.sessions.create({
    mode:           'payment',
    customer_email: email,
    line_items:     lineItems,
    success_url: `https://vivowineclub.com/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url:  `https://vivowineclub.com/checkout/${slug}`,
    billing_address_collection: 'required',
    metadata: {
      type:             'event',
      order_id:         orderId,
      event_slug:       slug,
      buyer_first_name: firstName,
      buyer_last_name:  lastName,
      buyer_email:      email,
      buyer_phone:      phone,
      ticket_count:     String(qty),
      biglietti_socio:  String(conto.bigliettiSocio),
      // Il totale dei soli biglietti, deciso qui. Chi conferma non
      // puo' ricalcolarlo: non sa chi e' socio ne' se lo sconto era
      // gia' stato speso, e rifacendo il conto a prezzo pieno
      // scriverebbe nella mail una cifra diversa da quella pagata.
      event_total_cents: String(conto.totaleCents),
      locale:           typeof body.locale === 'string' ? body.locale.slice(0, 8) : '',
      partner_code:     partnerCode ?? '',
      upsell_items:     upsellItems.length > 0 ? JSON.stringify(upsellItems).slice(0, 500) : '',
      consent_privacy_at:      consentNow,
      consent_privacy_version: PRIVACY_POLICY_VERSION,
      consent_terms_at:        consentNow,
      consent_terms_version:   TERMS_OF_SERVICE_VERSION,
      consent_marketing:       String(consentMarketing),
      consent_photo_video:     String(consentPhotoVideo),
      consent_ip:              consentIp ?? '',
    },
    locale: 'auto',
  });

  return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error('[/api/checkout/event] Unhandled error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 },
    );
  }
}
