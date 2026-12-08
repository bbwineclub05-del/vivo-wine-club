import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { Resend } from 'resend';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { membershipEmail } from '@/lib/emails/membership-emails';
import { notificaIscrizione } from '@/lib/emails/notifica-iscrizione';
import { preparaAccessoSocio } from '@/lib/member-access';
import { newMembershipFor } from '@/lib/membership';
import { consegnaTessera, creaTesseraDaCandidatura } from '@/lib/soci-da-candidatura';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const FROM = 'Vivo Wine Club <noreply@vivowineclub.com>';

/**
 * L'indirizzo raccolto da Stripe, per la tessera.
 *
 * E' dove va spedito il welcome pack. Nelle versioni recenti
 * dell'API sta dentro `collected_information`, in quelle vecchie
 * direttamente sulla sessione: si leggono entrambe perche' la riga
 * non si perda al prossimo aggiornamento di Stripe.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function datiSpedizione(session: any): Record<string, string | null> {
  const ship = session.collected_information?.shipping_details ?? session.shipping_details;
  if (!ship?.address) return {};
  return {
    shipping_name: ship.name ?? null,
    shipping_phone: session.customer_details?.phone ?? null,
    shipping_line1: ship.address.line1 ?? null,
    shipping_line2: ship.address.line2 ?? null,
    shipping_city: ship.address.city ?? null,
    shipping_postal: ship.address.postal_code ?? null,
    shipping_state: ship.address.state ?? null,
    shipping_country: ship.address.country ?? null,
  };
}

/**
 * Conferma il pagamento di una tessera al ritorno da Stripe.
 *
 * Si chiede a Stripe se quella sessione è stata pagata davvero: il
 * fatto che il browser sia tornato sulla pagina di successo non
 * dimostra niente, perché quell'indirizzo lo può aprire chiunque.
 *
 * Idempotente: la riga del pagamento è legata alla sessione da un
 * indice unico, e se risulta già pagata non si fa niente. Ricaricare
 * la pagina di ritorno non deve spostare la scadenza di un altro anno.
 */
export async function POST(request: Request) {
  try {
    const { sessionId } = await request.json();
    if (!sessionId) {
      return NextResponse.json({ error: 'Manca la sessione.' }, { status: 400 });
    }

    const session = await stripe.checkout.sessions.retrieve(String(sessionId));
    if (session.metadata?.type !== 'membership') {
      return NextResponse.json({ error: 'Sessione non valida.' }, { status: 400 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = getSupabaseAdmin() as any;

    const { data: payment } = await db
      .from('membership_payments')
      .select('*')
      .eq('stripe_session_id', session.id)
      .maybeSingle();

    /* Il primo anno di una candidatura accettata.
       Qui non c'e' nessuna riga di pagamento da aggiornare, perche'
       non c'e' ancora nessuna tessera: accettare, dal 2027, manda
       solo il conto. La tessera nasce adesso, che i soldi sono
       arrivati davvero, e non un momento prima.

       Ricaricare la pagina di ritorno non deve crearne una seconda:
       la candidatura e' scritta sulla tessera, e se la tessera c'e'
       gia' non si fa niente. */
    const candidaturaId = session.metadata?.application_id ?? null;

    if (!payment && candidaturaId) {
      const { data: gia } = await db
        .from('memberships')
        .select('member_id, expires_at, full_name')
        .eq('source_application_id', candidaturaId)
        .maybeSingle();

      if (gia) {
        return NextResponse.json({ ok: true, alreadyConfirmed: true, membership: gia });
      }

      if (session.payment_status !== 'paid') {
        return NextResponse.json({ error: 'Il pagamento non risulta completato.' }, { status: 402 });
      }

      const { data: candidatura } = await db
        .from('applications')
        .select('id, name, email, phone, city, date_of_birth, source, locale, archived')
        .eq('id', candidaturaId)
        .maybeSingle();

      if (!candidatura) {
        return NextResponse.json({ error: 'Candidatura non trovata.' }, { status: 404 });
      }

      // Il periodo e' quello che gli abbiamo mostrato al momento del
      // pagamento, non quello che risulterebbe oggi: fra il click e
      // il ritorno puo' esserci passata la mezzanotte di capodanno.
      const piano = newMembershipFor();
      const importo = Number(session.metadata?.amount_cents ?? piano.standard_price_cents);

      const { membership: nuova, errore } = await creaTesseraDaCandidatura(db, candidatura, {
        amountCents: importo,
        status: 'paid',
        periodStart: session.metadata?.period_start ?? piano.started_at,
        periodEnd: session.metadata?.period_end ?? piano.expires_at,
        standardCents: piano.standard_price_cents,
        offerCents: piano.offer_price_cents,
        offerExpires: piano.offer_expires_at,
        tier: piano.tier,
        stripeSessionId: session.id,
      });

      if (!nuova) {
        console.error('[memberships/confirm] tessera non creata:', errore);
        return NextResponse.json({ error: errore ?? 'Errore.' }, { status: 500 });
      }

      const spedizione = datiSpedizione(session);
      const { data: completa } = Object.keys(spedizione).length
        ? await db.from('memberships').update(spedizione).eq('id', nuova.id).select('*').single()
        : { data: nuova };

      const resend = new Resend(process.env.RESEND_API_KEY);
      await consegnaTessera(db, resend, completa, 'benvenuto', FROM);
      await notificaIscrizione(resend, completa, importo, 'iscrizione');

      return NextResponse.json({
        ok: true,
        membership: {
          member_id: completa.member_id,
          expires_at: completa.expires_at,
          full_name: completa.full_name,
        },
      });
    }

    if (!payment) {
      return NextResponse.json({ error: 'Pagamento non trovato.' }, { status: 404 });
    }

    // Già confermato: si risponde com'è andata, senza rifare niente.
    if (payment.status === 'paid') {
      const { data: m } = await db
        .from('memberships')
        .select('member_id, expires_at, full_name')
        .eq('id', payment.membership_id)
        .maybeSingle();
      return NextResponse.json({ ok: true, alreadyConfirmed: true, membership: m });
    }

    if (session.payment_status !== 'paid') {
      await db
        .from('membership_payments')
        .update({ status: 'failed' })
        .eq('id', payment.id);
      return NextResponse.json({ error: 'Il pagamento non risulta completato.' }, { status: 402 });
    }

    await db
      .from('membership_payments')
      .update({ status: 'paid', paid_at: new Date().toISOString() })
      .eq('id', payment.id);

    const shipping = datiSpedizione(session);

    // La scadenza si sposta, e i promemaria dell'anno appena chiuso si
    // azzerano: l'anno prossimo vanno rimandati da capo.
    const { data: membership } = await db
      .from('memberships')
      .update({
        expires_at: payment.period_end,
        reminded_30_at: null,
        reminded_7_at: null,
        reminded_0_at: null,
        updated_at: new Date().toISOString(),
        ...shipping,
      })
      .eq('id', payment.membership_id)
      .select('*')
      .single();

    // Le mail partono da qui, non da chi ha creato l'iscrizione:
    // prima della conferma di Stripe non c'era niente da confermare.
    //
    // Due invii indipendenti, e di proposito: quella al socio, che è
    // il benvenuto se non l'ha mai ricevuto e la ricevuta del rinnovo
    // se ce l'ha già, e quella a noi. Se salta una, l'altra parte
    // comunque, e nessuna delle due può far fallire la conferma: il
    // pagamento è andato a buon fine, e le mail si rimandano
    // dall'area riservata.
    if (membership?.email) {
      const resend = new Resend(process.env.RESEND_API_KEY);
      const primaVolta = !membership.welcome_sent_at;

      try {
        // Solo per chi arriva da zero: chi rinnova ha gia' una
        // password, e proporgli di impostarne una sarebbe sospetto.
        const accesso = primaVolta
          ? await preparaAccessoSocio(db, membership.email, membership.full_name)
          : null;

        const { subject, html } = membershipEmail(
          primaVolta ? 'benvenuto' : 'rinnovo',
          {
            fullName: membership.full_name,
            memberId: membership.member_id,
            expiresAt: membership.expires_at,
            renewalCents: membership.offer_price_cents ?? membership.standard_price_cents,
            standardCents: membership.standard_price_cents,
            paidCents: payment.amount_cents,
            passwordLink: accesso?.link ?? null,
            haPassword: accesso?.haPassword ?? false,
          },
          membership.locale,
        );
        const { error: mailErr } = await resend.emails.send({
          from: FROM,
          to: membership.email,
          subject,
          html,
        });
        if (mailErr) {
          console.error('[memberships/confirm] mail non mandata:', mailErr.message);
        } else if (primaVolta) {
          await db
            .from('memberships')
            .update({ welcome_sent_at: new Date().toISOString() })
            .eq('id', membership.id);
        }
      } catch (e) {
        console.error('[memberships/confirm] mail non mandata:', e);
      }

      // L'avviso a noi, in entrambi i casi: una tessera nuova pagata e
      // un socio che decide di restare un altro anno sono due cose che
      // vogliamo sapere subito, non andando a cercarle nell'area
      // riservata. Si occupa da sé dei propri errori.
      await notificaIscrizione(
        resend,
        membership,
        payment.amount_cents,
        primaVolta ? 'iscrizione' : 'rinnovo',
      );
    }

    // Alla pagina di ritorno tornano solo i tre campi che mostra: la
    // riga intera contiene indirizzo di spedizione, prezzi e mail, e
    // non ha motivo di uscire dal server.
    return NextResponse.json({
      ok: true,
      membership: membership
        ? {
            member_id: membership.member_id,
            expires_at: membership.expires_at,
            full_name: membership.full_name,
          }
        : null,
    });
  } catch (err) {
    console.error('[memberships/confirm]', err);
    return NextResponse.json({ error: 'Non sono riuscito a confermare.' }, { status: 500 });
  }
}
