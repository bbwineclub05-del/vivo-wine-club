import type { Resend } from 'resend';
import { membershipEmail } from '@/lib/emails/membership-emails';
import { preparaAccessoSocio } from '@/lib/member-access';
import { generateMemberId } from '@/lib/membership';

/**
 * Da candidatura a socio.
 *
 * Il passaggio succede in due posti diversi, e per un motivo preciso.
 *
 * Finche' l'iscrizione e' gratuita lo fa l'area riservata: premiamo
 * «Accetta» e la tessera nasce li', perche' non c'e' niente da
 * aspettare.
 *
 * Dal 2027 lo fa il ritorno da Stripe. Accettare non crea piu'
 * niente: manda una mail con la quota, e basta. Una tessera che
 * esiste prima del pagamento e' un socio che non ha pagato, e chi
 * guarda l'elenco non ha modo di distinguerlo da chi ha pagato
 * davvero.
 *
 * Due posti vuol dire due copie della stessa cosa, ed e' il motivo
 * per cui la scrittura sta qui dentro e non in nessuno dei due.
 */

export interface CandidaturaAccettata {
  id: string;
  name?: string | null;
  email: string;
  phone?: string | null;
  city?: string | null;
  date_of_birth?: string | null;
  source?: string | null;
  locale?: string | null;
  /** Vero per le richieste storiche: cambia solo il testo della mail. */
  archived?: boolean | null;
}

export interface PeriodoPagato {
  amountCents: number;
  /** `waived` nel periodo gratuito, `paid` quando Stripe ha confermato. */
  status: 'waived' | 'paid';
  periodStart: string;
  periodEnd: string;
  standardCents: number;
  offerCents: number | null;
  offerExpires: string | null;
  tier: string;
  stripeSessionId?: string | null;
}

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Crea la tessera e la sua riga di pagamento.
 *
 * Il numero di tessera e' casuale su una colonna unica: una
 * collisione e' improbabile, ma non deve far fallire l'operazione.
 */
export async function creaTesseraDaCandidatura(
  db: any,
  app: CandidaturaAccettata,
  periodo: PeriodoPagato,
): Promise<{ membership?: any; errore?: string }> {
  const email = (app.email ?? '').trim().toLowerCase();
  let inserted = null;

  for (let tentativo = 0; tentativo < 5 && !inserted; tentativo++) {
    const { data, error } = await db
      .from('memberships')
      .insert({
        email,
        full_name: (app.name ?? '').trim() || null,
        phone: app.phone ?? null,
        city: app.city ?? null,
        date_of_birth: app.date_of_birth ?? null,
        source: app.source ?? null,
        // La lingua in cui si era candidato: e' con quella che gli
        // scriviamo, oggi e fra un anno al rinnovo.
        locale: app.locale ?? null,
        member_id: generateMemberId(),
        tier: periodo.tier,
        started_at: periodo.periodStart,
        expires_at: periodo.periodEnd,
        standard_price_cents: periodo.standardCents,
        offer_price_cents: periodo.offerCents,
        offer_expires_at: periodo.offerExpires,
        source_application_id: app.id,
      })
      .select()
      .single();

    if (!error) inserted = data;
    else if (!(error.code === '23505' && String(error.message).includes('member_id'))) {
      return { errore: error.message };
    }
  }

  if (!inserted) return { errore: 'Riprova fra un istante.' };

  await db.from('membership_payments').insert({
    membership_id: inserted.id,
    amount_cents: periodo.amountCents,
    period_start: periodo.periodStart,
    period_end: periodo.periodEnd,
    status: periodo.status,
    paid_at: new Date().toISOString(),
    stripe_session_id: periodo.stripeSessionId ?? null,
  });

  return { membership: inserted };
}

/**
 * La mail che consegna la tessera, e l'accesso per usarla.
 *
 * Il testo cambia a seconda di chi legge: chi si e' candidato adesso
 * riceve il benvenuto, chi arriva dall'archivio l'attivazione, perche'
 * si era proposto mesi fa e raccontargli il club da capo suonerebbe
 * falso.
 *
 * Se l'invio fallisce la tessera resta: e' gia' creata, e cancellarla
 * per una mail mancata sarebbe peggio. `welcome_sent_at` resta vuoto,
 * quindi si vede a colpo d'occhio chi e' rimasto senza, e dalla scheda
 * Tessere la mail si rimanda.
 */
export async function consegnaTessera(
  db: any,
  resend: Resend,
  membership: any,
  kind: 'benvenuto' | 'attivazione',
  from: string,
): Promise<string> {
  try {
    const accesso = await preparaAccessoSocio(db, membership.email, membership.full_name);
    const { subject, html } = membershipEmail(
      kind,
      {
        fullName: membership.full_name,
        memberId: membership.member_id,
        expiresAt: membership.expires_at,
        renewalCents: membership.offer_price_cents ?? membership.standard_price_cents,
        standardCents: membership.standard_price_cents,
        passwordLink: accesso.link,
        haPassword: accesso.haPassword,
      },
      membership.locale,
    );

    const { error } = await resend.emails.send({
      from,
      replyTo: 'info@vivowineclub.com',
      to: membership.email,
      subject,
      html,
    });
    if (error) throw new Error(error.message);

    await db
      .from('memberships')
      .update({ welcome_sent_at: new Date().toISOString() })
      .eq('id', membership.id);

    return accesso.haPassword
      ? 'Tessera creata e mail mandata.'
      : 'Tessera creata e mail mandata, con il link per impostare la password.';
  } catch (e) {
    console.error('[consegnaTessera] mail non mandata:', e);
    return `Tessera creata, ma la mail non è partita: ${
      e instanceof Error ? e.message : 'errore'
    }. Puoi rimandarla dalla scheda Tessere.`;
  }
}
