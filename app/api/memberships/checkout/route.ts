import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { newMembershipFor, nextExpiry, priceFor, type Membership } from '@/lib/membership';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

/**
 * Il pagamento della tessera: primo anno o rinnovo.
 *
 * Pagamento singolo, come i biglietti degli eventi, non un abbonamento
 * che addebita da solo. Per qualche decina di soci all'anno gli
 * abbonamenti vorrebbero webhook, gestione dei pagamenti falliti e
 * delle carte scadute: molta macchina per poco. E un rinnovo esplicito
 * è più gentile di un addebito silenzioso.
 *
 * Il prezzo non arriva dal browser: lo decide il server leggendo la
 * riga della persona. Altrimenti chiunque potrebbe aprire gli
 * strumenti per sviluppatori e rinnovare per un euro.
 */
export async function POST(request: Request) {
  try {
    const { membershipId, email } = await request.json().catch(() => ({}));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = getSupabaseAdmin() as any;

    // Dall'area del socio non arriva niente nel corpo: la tessera è
    // quella di chi ha fatto l'accesso, e l'indirizzo lo si chiede al
    // token invece di fidarsi di quello che manda il browser.
    let lookupEmail = String(email ?? '').trim().toLowerCase();
    if (!membershipId && !lookupEmail) {
      const bearer = request.headers.get('Authorization')?.replace('Bearer ', '').trim();
      if (bearer) {
        const { data: { user } } = await getSupabaseAdmin().auth.getUser(bearer);
        lookupEmail = (user?.email ?? '').trim().toLowerCase();
      }
    }

    // Per email si prende la più recente: due tessere sullo stesso
    // indirizzo non devono impedire un rinnovo.
    const { data: membership } = membershipId
      ? await db.from('memberships').select('*').eq('id', membershipId).maybeSingle()
      : await db
          .from('memberships')
          .select('*')
          .ilike('email', lookupEmail)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

    /* Nessuna tessera su questo indirizzo: puo' essere una
       candidatura accettata che deve ancora pagare.

       Dal 2027 accettare non crea piu' niente, quindi qui non c'e'
       una riga da leggere: il prezzo e il periodo li decide il
       calendario, come per chiunque entri oggi, e viaggiano dentro la
       sessione di Stripe. La tessera la crea il ritorno dal
       pagamento, in `/api/memberships/confirm`.

       Nessuna riga in `membership_payments`: non esiste ancora la
       tessera a cui attaccarla. Un pagamento abbandonato non lascia
       traccia, ed e' l'unico modo per non lasciare in giro tessere
       mai pagate. */
    if (!membership) {
      const { data: candidatura } = lookupEmail
        ? await db
            .from('applications')
            .select('id, name, email, locale')
            .ilike('email', lookupEmail)
            .eq('status', 'approved')
            .eq('archived', false)
            .order('decided_at', { ascending: false })
            .limit(1)
            .maybeSingle()
        : { data: null };

      if (!candidatura) {
        return NextResponse.json({ error: 'Tessera non trovata.' }, { status: 404 });
      }

      const piano = newMembershipFor();

      /* Niente da pagare, niente pagamento. Nel periodo gratuito la
         tessera nasce gia' quando accettiamo, quindi una candidatura
         accettata senza tessera non dovrebbe esistere: se qualcuno
         arriva lo stesso su questa pagina, meglio dirglielo che
         chiedergli trenta euro che non deve. */
      if (piano.dueNowCents === 0) {
        return NextResponse.json(
          { error: 'Non c\u2019è niente da pagare: scrivici e sistemiamo noi.' },
          { status: 409 },
        );
      }

      const sessione = await stripe.checkout.sessions.create({
        mode: 'payment',
        customer_email: candidatura.email,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'eur',
              unit_amount: piano.dueNowCents,
              product_data: {
                name: `Membership VIVO Wine Club ${piano.expires_at.slice(0, 4)}`,
                description: 'Quota annuale, primo anno',
              },
            },
          },
        ],
        success_url: 'https://vivowineclub.com/membership/success?session_id={CHECKOUT_SESSION_ID}',
        cancel_url: 'https://vivowineclub.com/membership/attiva',
        billing_address_collection: 'required',
        shipping_address_collection: {
          allowed_countries: ['IT', 'FR', 'ES', 'DE', 'AT', 'BE', 'NL', 'LU', 'PT', 'CH', 'IE'],
        },
        phone_number_collection: { enabled: true },
        custom_text: {
          shipping_address: {
            message: 'Dove ti spediamo il welcome pack con il cavatappi VIVO.',
          },
        },
        metadata: {
          type: 'membership',
          application_id: candidatura.id,
          period_start: piano.started_at,
          period_end: piano.expires_at,
          amount_cents: String(piano.dueNowCents),
        },
      });

      return NextResponse.json({ url: sessione.url, amountCents: piano.dueNowCents });
    }
    if (membership.cancelled_at) {
      return NextResponse.json({ error: 'Questa tessera è stata annullata.' }, { status: 400 });
    }

    const price = priceFor(membership as Membership);

    /* Che periodo si sta pagando.
       Di norma e' il prossimo: si rinnova dalla scadenza in avanti.
       Ma una tessera accettata dall'area riservata nasce con il primo
       anno ancora da pagare, e la sua riga in attesa esiste gia' con
       le date giuste. Senza guardarla, pagare quel primo anno avrebbe
       spostato la scadenza di un anno in piu' di quello incassato.
       La riga del primo periodo si riconosce da una cosa sola: comincia
       il giorno in cui la tessera e' nata. I rinnovi cominciano dalla
       scadenza. */
    const { data: primoPeriodo } = await db
      .from('membership_payments')
      .select('*')
      .eq('membership_id', membership.id)
      .eq('status', 'pending')
      .eq('period_start', membership.started_at)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    const periodStart = primoPeriodo ? primoPeriodo.period_start : membership.expires_at;
    const periodEnd = primoPeriodo ? primoPeriodo.period_end : nextExpiry(membership as Membership);

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: membership.email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'eur',
            unit_amount: price.cents,
            product_data: {
              name: `Membership VIVO Wine Club ${periodEnd.slice(0, 4)}`,
              description: price.discounted
                ? `Rinnovo anticipato${membership.member_id ? ` · tessera ${membership.member_id}` : ''}`
                : `Tessera annuale${membership.member_id ? ` · ${membership.member_id}` : ''}`,
            },
          },
        },
      ],
      success_url:
        'https://vivowineclub.com/membership/success?session_id={CHECKOUT_SESSION_ID}',
      cancel_url: 'https://vivowineclub.com/membership',
      billing_address_collection: 'required',
      // L'indirizzo serve per il welcome pack: il cavatappi va
      // spedito, e chiederlo dopo vuol dire rincorrere le persone via
      // mail. Qui lo si chiede una volta, mentre pagano.
      shipping_address_collection: {
        allowed_countries: ['IT', 'FR', 'ES', 'DE', 'AT', 'BE', 'NL', 'LU', 'PT', 'CH', 'IE'],
      },
      phone_number_collection: { enabled: true },
      custom_text: {
        shipping_address: {
          message: 'Dove ti spediamo il welcome pack con il cavatappi VIVO.',
        },
      },
      metadata: {
        type: 'membership',
        membership_id: membership.id,
        period_start: periodStart,
        period_end: periodEnd,
        amount_cents: String(price.cents),
      },
    });

    // La riga del pagamento, in attesa: se la persona non completa il
    // checkout resta 'pending' e si vede che ci ha provato, invece di
    // non lasciare traccia. Quella del primo anno esiste gia' e si
    // aggiorna, cosi' non si accumulano due righe per lo stesso
    // periodo.
    if (primoPeriodo) {
      await db
        .from('membership_payments')
        .update({ amount_cents: price.cents, stripe_session_id: session.id })
        .eq('id', primoPeriodo.id);
    } else {
      await db.from('membership_payments').insert({
        membership_id: membership.id,
        amount_cents: price.cents,
        period_start: periodStart,
        period_end: periodEnd,
        status: 'pending',
        stripe_session_id: session.id,
      });
    }

    return NextResponse.json({ url: session.url, amountCents: price.cents });
  } catch (err) {
    console.error('[memberships/checkout]', err);
    return NextResponse.json({ error: 'Non sono riuscito ad aprire il pagamento.' }, { status: 500 });
  }
}
