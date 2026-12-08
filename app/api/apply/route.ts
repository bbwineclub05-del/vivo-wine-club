import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getClientIp, PRIVACY_POLICY_VERSION } from '@/lib/consent';
import { emailLocale } from '@/lib/emails/membership-emails';
import {
  avvisoCandidaturaSocio,
  candidaturaSocioRicevuta,
} from '@/lib/emails/candidatura-socio-emails';
import {
  ETA_MASSIMA,
  MIN_ESPERIENZA,
  MIN_MOTIVAZIONE,
  ageOn,
  etaAmmessa,
  lunghezzaUtile,
} from '@/lib/membership';

/**
 * Candidarsi come socio.
 *
 * Fino a ieri questo modulo creava la tessera e incassava: si
 * compilava, si pagava, si era dentro. Adesso in mezzo c'e' una
 * lettura. Il club resta piccolo per scelta, e chi entra lo decidiamo
 * noi dopo aver letto perche' vuole entrare.
 *
 * Qui dentro non nasce nessuna tessera: nasce una riga in
 * `applications`, con le due risposte. La tessera la crea
 * `/api/memberships/from-application`, quando qualcuno di noi premo il
 * pulsante nell'area riservata.
 *
 * Partono due mail: la ricevuta a chi si e' candidato, nella sua
 * lingua, e l'avviso a noi con le risposte per esteso. Nessuna delle
 * due puo' far fallire la candidatura: la riga e' salvata, e una mail
 * mancata si rimedia, una candidatura persa no.
 */

const FROM = 'Vivo Wine Club <noreply@vivowineclub.com>';
const A_NOI = 'info@vivowineclub.com';

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const email = String(body.email ?? '').trim().toLowerCase();
    const name = String(body.name ?? body.full_name ?? '').trim();

    if (!email.includes('@')) {
      return NextResponse.json({ error: 'Serve un indirizzo email valido.' }, { status: 400 });
    }
    if (!name) {
      return NextResponse.json({ error: 'Serve il nome.' }, { status: 400 });
    }
    if (body.consent_privacy !== true) {
      return NextResponse.json({ error: 'Serve il consenso alla privacy.' }, { status: 400 });
    }

    /* Del telefono si contano le cifre e basta, senza imporre un
       formato: in Francia si scrive 06 12 34 56 78, in Italia
       +39 333 1234567, e rifiutare uno dei due vuol dire perdere una
       persona per una regola nostra. */
    const phone = String(body.phone ?? '').trim();
    if (phone.replace(/\D/g, '').length < 6) {
      return NextResponse.json({ error: 'Serve un numero di telefono.' }, { status: 400 });
    }
    const city = String(body.city ?? '').trim();
    if (!city) {
      return NextResponse.json({ error: 'Serve la città di residenza.' }, { status: 400 });
    }
    const source = String(body.source ?? '').trim();
    if (!source) {
      return NextResponse.json({ error: 'Serve sapere come ci hai conosciuto.' }, { status: 400 });
    }

    // Il club e' per chi ha meno di trentacinque anni. Il modulo lo
    // dice prima, ma e' qui che la regola vale: una richiesta puo'
    // arrivare da qualunque parte, non solo dal nostro modulo.
    const dob = String(body.date_of_birth ?? '').trim();
    if (!dob) {
      return NextResponse.json({ error: 'Serve la data di nascita.', code: 'dob_missing' }, { status: 400 });
    }
    if (!etaAmmessa(dob)) {
      return NextResponse.json(
        {
          error: `Il club è riservato a chi ha meno di ${ETA_MASSIMA} anni.`,
          code: 'age_not_eligible',
        },
        { status: 422 },
      );
    }

    // Le due risposte. Il minimo lo conta anche il modulo mentre si
    // scrive, ma un controllo che gira solo nel browser non e' un
    // controllo.
    const motivation = String(body.motivation ?? '').trim();
    const experience = String(body.experience ?? '').trim();
    if (lunghezzaUtile(motivation) < MIN_MOTIVAZIONE) {
      return NextResponse.json(
        { error: `Raccontaci di più: almeno ${MIN_MOTIVAZIONE} caratteri.`, code: 'motivation_short' },
        { status: 400 },
      );
    }
    if (lunghezzaUtile(experience) < MIN_ESPERIENZA) {
      return NextResponse.json(
        { error: `Raccontaci di più: almeno ${MIN_ESPERIENZA} caratteri.`, code: 'experience_short' },
        { status: 400 },
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = getSupabaseAdmin() as any;

    // Chi ha gia' la tessera non si candida: si accede.
    const { data: socio } = await db
      .from('memberships')
      .select('id')
      .ilike('email', email)
      .maybeSingle();

    if (socio) {
      return NextResponse.json(
        { error: 'Questo indirizzo ha già una tessera.', alreadyMember: true },
        { status: 409 },
      );
    }

    // E chi ha gia' scritto non riscrive: la candidatura e' una, e
    // vederne tre della stessa persona non aiuta a decidere.
    const { data: aperta } = await db
      .from('applications')
      .select('id')
      .ilike('email', email)
      .eq('archived', false)
      .eq('status', 'pending')
      .maybeSingle();

    if (aperta) {
      return NextResponse.json(
        { error: 'Abbiamo già la tua candidatura.', code: 'already_applied' },
        { status: 409 },
      );
    }

    const adesso = new Date().toISOString();
    const locale = emailLocale(body.locale);

    const { data: candidatura, error } = await db
      .from('applications')
      .insert({
        name,
        email,
        phone,
        city,
        date_of_birth: dob,
        age: ageOn(dob),
        source,
        motivation,
        experience,
        status: 'pending',
        // Non e' archivio: e' una candidatura da leggere adesso, e
        // sta nella scheda Richieste e non in quella storica.
        archived: false,
        // La lingua in cui stava leggendo il sito: e' con quella che
        // gli risponderemo.
        locale,
        consent_privacy_accepted_at: adesso,
        consent_privacy_version: PRIVACY_POLICY_VERSION,
        consent_age_confirmed: body.consent_age === true,
        consent_marketing: body.consent_marketing === true,
        consent_marketing_accepted_at: body.consent_marketing === true ? adesso : null,
        consent_ip: getClientIp(request),
      })
      .select()
      .single();

    if (error) {
      console.error('[apply]', error.message);
      return NextResponse.json({ error: 'Non sono riuscito a salvare la candidatura.' }, { status: 500 });
    }

    // Le mail dopo il salvataggio, e indipendenti fra loro: se salta
    // la ricevuta, l'avviso a noi parte comunque, e viceversa.
    const resend = new Resend(process.env.RESEND_API_KEY);
    const ricevuta = candidaturaSocioRicevuta(candidatura);
    const avviso = avvisoCandidaturaSocio(candidatura);

    const esiti = await Promise.allSettled([
      resend.emails.send({
        from: FROM,
        replyTo: A_NOI,
        to: email,
        subject: ricevuta.subject,
        html: ricevuta.html,
      }),
      resend.emails.send({
        from: FROM,
        to: A_NOI,
        subject: avviso.subject,
        html: avviso.html,
      }),
    ]);
    for (const esito of esiti) {
      if (esito.status === 'rejected') console.error('[apply] mail non mandata:', esito.reason);
      else if (esito.value.error) console.error('[apply] mail non mandata:', esito.value.error.message);
    }

    return NextResponse.json({ ok: true, applicationId: candidatura.id });
  } catch (err) {
    console.error('[apply]', err);
    return NextResponse.json({ error: 'Richiesta non valida.' }, { status: 400 });
  }
}
