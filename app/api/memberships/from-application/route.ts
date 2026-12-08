import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { requireAdminOrStaff } from '@/lib/auth-guard';
import { newMembershipFor } from '@/lib/membership';
import { candidaturaSocioAccettata } from '@/lib/emails/candidatura-socio-emails';
import { consegnaTessera, creaTesseraDaCandidatura } from '@/lib/soci-da-candidatura';

const FROM = 'Vivo Wine Club <noreply@vivowineclub.com>';

/**
 * Accetta una candidatura.
 *
 * E' il pulsante dell'area riservata, l'unico posto da cui si entra
 * nel club: dal modulo pubblico nasce una candidatura, non un socio.
 *
 * Serve due code. Le candidature arrivate dal sito, che si leggono e
 * si decidono; e le trentotto storiche in archivio, di quando le
 * iscrizioni si valutavano una per una.
 *
 * Quello che succede dopo lo decide il prezzo del momento.
 *
 *  - **Finche' l'iscrizione e' gratuita** la tessera nasce qui, e
 *    parte subito la mail con il numero e il modo di entrare: non
 *    c'e' niente da aspettare. Il benvenuto a chi si e' candidato
 *    adesso, l'attivazione a chi arriva dall'archivio.
 *  - **Dal 2027** qui non nasce niente. Parte una mail sola, quella
 *    con la quota e il collegamento al pagamento, e la tessera la
 *    crea il ritorno da Stripe. Una tessera che esiste prima del
 *    pagamento e' un socio che non ha pagato, e nell'elenco non si
 *    distingue da chi ha pagato davvero.
 *
 * Premere il pulsante una seconda volta su una candidatura in attesa
 * rimanda la mail del pagamento: e' il modo di dire «non gli e'
 * arrivata» senza dover scrivere a mano.
 */
export async function POST(request: Request) {
  const auth = await requireAdminOrStaff(request);
  if (!auth.ok) return auth.response;

  try {
    const { applicationId } = await request.json();
    if (!applicationId) {
      return NextResponse.json({ error: 'Manca la richiesta.' }, { status: 400 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = getSupabaseAdmin() as any;

    const { data: app } = await db
      .from('applications')
      .select('id, name, email, phone, city, date_of_birth, source, locale, archived')
      .eq('id', applicationId)
      .maybeSingle();

    if (!app) return NextResponse.json({ error: 'Richiesta non trovata.' }, { status: 404 });

    const email = (app.email ?? '').trim().toLowerCase();
    if (!email.includes('@')) {
      return NextResponse.json(
        { error: 'La richiesta non ha un indirizzo valido.' },
        { status: 400 },
      );
    }

    const { data: existing } = await db
      .from('memberships')
      .select('id, member_id')
      .ilike('email', email)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: `Questa persona ha già la tessera ${existing.member_id}.` },
        { status: 409 },
      );
    }

    // La candidatura e' decisa: resta scritto quando, e da chi. Senza
    // questo una richiesta accettata resterebbe in coda come se
    // nessuno l'avesse mai guardata.
    await db
      .from('applications')
      .update({ status: 'approved', decided_at: new Date().toISOString(), decided_by: auth.email })
      .eq('id', app.id);

    const plan = newMembershipFor();
    const resend = new Resend(process.env.RESEND_API_KEY);

    /* ── C'e' la quota da pagare: si manda solo il conto ── */
    if (plan.dueNowCents > 0) {
      const quota = `${Math.floor(plan.dueNowCents / 100)} €`;
      try {
        const { subject, html } = candidaturaSocioAccettata(
          { name: app.name, email, locale: app.locale },
          plan.dueNowCents,
        );
        const { error: mailErr } = await resend.emails.send({
          from: FROM,
          replyTo: 'info@vivowineclub.com',
          to: email,
          subject,
          html,
        });
        if (mailErr) throw new Error(mailErr.message);

        return NextResponse.json({
          membership: null,
          inAttesaDiPagamento: true,
          avviso: `Accettata: gli è arrivata la mail con la quota da pagare (${quota}). La tessera nasce quando paga.`,
        });
      } catch (e) {
        console.error('[memberships/from-application] mail non mandata:', e);
        return NextResponse.json({
          membership: null,
          inAttesaDiPagamento: true,
          avviso: `Accettata, ma la mail con il pagamento non è partita: ${
            e instanceof Error ? e.message : 'errore'
          }. Riprova, oppure mandagli a mano vivowineclub.com/membership/attiva`,
        });
      }
    }

    /* ── Periodo gratuito: la tessera nasce adesso ── */
    const { membership, errore } = await creaTesseraDaCandidatura(db, app, {
      amountCents: plan.dueNowCents,
      status: 'waived',
      periodStart: plan.started_at,
      periodEnd: plan.expires_at,
      standardCents: plan.standard_price_cents,
      offerCents: plan.offer_price_cents,
      offerExpires: plan.offer_expires_at,
      tier: plan.tier,
    });

    if (!membership) {
      return NextResponse.json({ error: errore ?? 'Errore.' }, { status: 500 });
    }

    const avviso = await consegnaTessera(
      db,
      resend,
      membership,
      app.archived ? 'attivazione' : 'benvenuto',
      FROM,
    );

    return NextResponse.json({ membership, avviso });
  } catch (err) {
    console.error('[memberships/from-application]', err);
    return NextResponse.json({ error: 'Richiesta non valida.' }, { status: 400 });
  }
}
