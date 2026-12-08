'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { motion, useReducedMotion } from 'framer-motion';
import Link from 'next/link';

import {
  ETA_MASSIMA,
  MIN_ESPERIENZA,
  MIN_MOTIVAZIONE,
  etaAmmessa,
  lunghezzaUtile,
  maxDob,
  minDob,
} from '@/lib/membership';
import { CampoTelefono } from '@/components/ui/CampoTelefono';
import { SOCIALS, SocialIcon } from '@/components/ui/SocialIcons';

/**
 * Candidarsi al club.
 *
 * Qui non si compra niente. Da questo modulo nasce una candidatura: la
 * leggiamo, e se la risposta è sì la tessera arriva da noi. È il
 * passaggio che prima non c'era, quando bastava pagare per essere
 * dentro, e serve a una cosa sola: sapere chi entra.
 *
 * Due domande, con un minimo di caratteri che si vede scendere mentre
 * si scrive. Il minimo non è un ostacolo messo per far fatica: è la
 * differenza fra una risposta che si può leggere e «mi piace il vino».
 * Il numero sta in lib/membership.ts, dove lo legge anche la rotta che
 * salva, perché un minimo controllato solo qui non è un minimo.
 */

const FIELD =
  'w-full rounded-2xl border border-rule-paper bg-paper px-4 py-3.5 text-body text-on-paper ' +
  'placeholder:text-on-paper-muted/60 transition-colors focus:border-accent/50 focus:outline-none [font-size:16px]';

/** Il profilo: lo stesso del piede del sito, scritto una volta sola. */
const INSTAGRAM = SOCIALS.find((s) => s.label === 'Instagram')!.href;

const AREA = `${FIELD} min-h-[132px] resize-y leading-relaxed`;

function Label({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-fine font-medium text-on-paper">
      {children}
    </label>
  );
}

/** Quello che resta da dire a chi ha appena finito di scrivere. */
interface Done {
  name: string;
}

export function MembershipForm() {
  const t = useTranslations('membership');
  const tc = useTranslations('consent');
  const locale = useLocale();
  const reduce = useReducedMotion();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    city: '',
    dateOfBirth: '',
    source: '',
    motivation: '',
    experience: '',
  });
  const [confirmEmail, setConfirmEmail] = useState('');
  const [privacy, setPrivacy] = useState(false);
  const [age, setAge] = useState(false);
  const [marketing, setMarketing] = useState(false);

  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState('');

  const emailsMatch = form.email.length > 0 && form.email === confirmEmail;

  /* Da maggiorenni e sotto i trent'anni: la regola sta in
     `lib/membership.ts`, la stessa che applica la rotta che salva.
     Qui serve solo a dirlo prima, non a decidere. */
  const dobOk = form.dateOfBirth.length > 0 && etaAmmessa(form.dateOfBirth);
  const dobFuori = form.dateOfBirth.length > 0 && !dobOk;

  /* Il telefono: un numero, non un segno di spunta. Si contano le
     cifre e basta — sei e' il minimo plausibile con il prefisso — e
     non si impone un formato: i francesi scrivono 06 12 34 56 78, gli
     italiani +39 333 1234567, e rifiutare uno dei due vuol dire
     perdere un socio per una regola nostra. */
  const telefonoOk = form.phone.replace(/\D/g, '').length >= 6;
  const telefonoStorto = form.phone.trim().length > 0 && !telefonoOk;

  /* Le due risposte. Si contano i caratteri utili, quelli che
     restano togliendo gli spazi ai bordi: altrimenti centocinquanta
     spazi passerebbero il controllo. */
  const mancaMotivazione = Math.max(0, MIN_MOTIVAZIONE - lunghezzaUtile(form.motivation));
  const mancaEsperienza = Math.max(0, MIN_ESPERIENZA - lunghezzaUtile(form.experience));

  const canSubmit =
    emailsMatch &&
    dobOk &&
    telefonoOk &&
    form.source !== '' &&
    mancaMotivazione === 0 &&
    mancaEsperienza === 0 &&
    privacy &&
    age &&
    !loading;

  function set(field: keyof typeof form) {
    return (
      e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
    ) => setForm((p) => ({ ...p, [field]: e.target.value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.fullName,
          email: form.email,
          phone: form.phone,
          city: form.city,
          date_of_birth: form.dateOfBirth || null,
          source: form.source,
          motivation: form.motivation,
          experience: form.experience,
          // La lingua in cui stava leggendo il sito: è con quella che
          // gli risponderemo. Più affidabile della nazionalità, che non
          // dice in che lingua una persona preferisce ricevere le mail.
          locale,
          consent_privacy: privacy,
          consent_age: age,
          consent_marketing: marketing,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (data.alreadyMember) {
        setError(t('alreadyMember'));
        return;
      }
      if (data.code === 'already_applied') {
        setError(t('alreadyApplied'));
        return;
      }
      if (data.code === 'age_not_eligible') {
        setError(t('ageLimitError', { max: ETA_MASSIMA }));
        return;
      }
      if (!res.ok) throw new Error(data.error ?? t('errApply'));

      setDone({ name: form.fullName.trim().split(' ')[0] });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errApply'));
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <p className="ds-display text-[28px] leading-tight tracking-[-0.02em]">
          {t('sentHeading', { name: done.name })}
        </p>
        <p className="mt-4 text-lead text-on-paper-muted">{t('sentBody')}</p>
        <p className="mt-3 text-body text-on-paper-muted">{t('sentNext')}</p>

        {/* Instagram prima di tutto il resto.
            Questa schermata e' l'unico momento in cui una persona ha
            appena deciso di entrare e non ha niente da fare: aspetta
            una risposta che arriva fra giorni. Mandarla sul profilo
            adesso vale piu' di qualsiasi collegamento messo altrove,
            e «torna alla home» non e' un'azione, e' un'uscita. */}
        <p className="mt-6 text-body text-on-paper-muted">{t('sentInstagram')}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a
            href={INSTAGRAM}
            target="_blank"
            rel="noopener noreferrer"
            className="ds-press inline-flex min-h-[52px] items-center gap-2 rounded-full bg-accent px-6 text-fine font-medium text-paper transition-colors hover:bg-accent-lift"
          >
            <SocialIcon label="Instagram" size={17} />
            {t('followInstagram')}
          </a>
          <Link
            href="/"
            className="inline-flex min-h-[52px] items-center rounded-full border border-rule-paper px-6 text-fine font-medium transition-colors hover:border-accent/40"
          >
            {t('backToHome')}
          </Link>
        </div>
      </motion.div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      {/* Quanto costa, prima dei campi: è la domanda che uno si fa. */}
      <div className="rounded-2xl border border-rule-paper p-5">
        <p className="ds-display text-[22px] leading-none tracking-[-0.02em]">{t('priceFree')}</p>
        <p className="mt-2.5 text-body text-on-paper-muted">{t('priceFreeNote')}</p>
        <p className="mt-3 border-t border-rule-paper pt-3 text-fine text-on-paper-muted">
          {t('ageLimitRule', { max: ETA_MASSIMA })}
        </p>
      </div>

      <div>
        <Label htmlFor="m-name">{t('labelFullName')}</Label>
        <input
          id="m-name"
          type="text"
          required
          placeholder={t('placeholderFullName')}
          value={form.fullName}
          onChange={set('fullName')}
          className={FIELD}
          autoComplete="name"
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="m-email">{t('labelEmail')}</Label>
          <input
            id="m-email"
            type="email"
            required
            placeholder="your@email.com"
            value={form.email}
            onChange={set('email')}
            className={FIELD}
            autoComplete="email"
          />
        </div>
        <div>
          <Label htmlFor="m-email2">{t('labelConfirmEmail')}</Label>
          <input
            id="m-email2"
            type="email"
            required
            placeholder="your@email.com"
            autoComplete="off"
            value={confirmEmail}
            onChange={(e) => setConfirmEmail(e.target.value)}
            className={FIELD}
          />
          {confirmEmail.length > 0 && !emailsMatch && (
            <p className="mt-2 text-fine text-accent">{t('emailMismatch')}</p>
          )}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="m-phone">{t('labelPhone')}</Label>
          <CampoTelefono
            id="m-phone"
            required
            value={form.phone}
            onChange={(v) => setForm((p) => ({ ...p, phone: v }))}
            ariaInvalid={telefonoStorto}
            className={FIELD}
          />
          {telefonoStorto && <p className="mt-2 text-fine text-accent">{t('phoneInvalid')}</p>}
        </div>
        <div>
          <Label htmlFor="m-city">{t('labelCity')}</Label>
          <input
            id="m-city"
            type="text"
            required
            placeholder={t('placeholderCity')}
            value={form.city}
            onChange={set('city')}
            className={FIELD}
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="m-dob">{t('labelDob')}</Label>
          <input
            id="m-dob"
            type="date"
            required
            min={minDob()}
            max={maxDob()}
            value={form.dateOfBirth}
            onChange={set('dateOfBirth')}
            aria-invalid={dobFuori || undefined}
            aria-describedby="m-dob-nota"
            className={FIELD}
          />
          <p id="m-dob-nota" className={`mt-2 text-fine ${dobFuori ? 'text-accent' : 'text-on-paper-muted'}`}>
            {dobFuori ? t('ageLimitError', { max: ETA_MASSIMA }) : t('ageLimitHint', { max: ETA_MASSIMA })}
          </p>
        </div>
        <div>
          <Label htmlFor="m-source">{t('labelSource')}</Label>
          <select
            id="m-source"
            required
            value={form.source}
            onChange={set('source')}
            className={FIELD}
          >
            <option value="">{t('selectOption')}</option>
            <option value="Instagram">{t('sourceInstagram')}</option>
            <option value="TikTok">{t('sourceTiktok')}</option>
            <option value="LinkedIn">{t('sourceLinkedin')}</option>
            <option value="Friend">{t('sourceFriend')}</option>
            <option value="Event">{t('sourceEvent')}</option>
            <option value="Other">{t('sourceOther')}</option>
          </select>
        </div>
      </div>

      {/* Le due domande. Stanno dopo i dati e prima dei consensi: si
          scrive quando si è già deciso di candidarsi, non prima. */}
      <div>
        <Label htmlFor="m-motivation">{t('labelMotivation')}</Label>
        <textarea
          id="m-motivation"
          required
          rows={5}
          placeholder={t('placeholderMotivation')}
          value={form.motivation}
          onChange={set('motivation')}
          aria-describedby="m-motivation-conta"
          className={AREA}
        />
        <p id="m-motivation-conta" className="mt-2 text-fine text-on-paper-muted">
          {mancaMotivazione > 0 ? t('charsLeft', { n: mancaMotivazione }) : '\u00a0'}
        </p>
      </div>

      <div>
        <Label htmlFor="m-experience">{t('labelExperience')}</Label>
        <textarea
          id="m-experience"
          required
          rows={4}
          placeholder={t('placeholderExperience')}
          value={form.experience}
          onChange={set('experience')}
          aria-describedby="m-experience-conta"
          className={AREA}
        />
        <p id="m-experience-conta" className="mt-2 text-fine text-on-paper-muted">
          {mancaEsperienza > 0 ? t('charsLeft', { n: mancaEsperienza }) : '\u00a0'}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={privacy}
            onChange={(e) => setPrivacy(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-accent)]"
          />
          <span className="text-fine text-on-paper-muted">
            {tc.rich('privacyRequired', {
              privacyLink: (c) => (
                <a href="/privacy-policy" className="underline">
                  {c}
                </a>
              ),
            })}
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={age}
            onChange={(e) => setAge(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-accent)]"
          />
          <span className="text-fine text-on-paper-muted">{tc('ageConfirmation')}</span>
        </label>
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={marketing}
            onChange={(e) => setMarketing(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-accent)]"
          />
          <span className="text-fine text-on-paper-muted">{tc('marketingOptional')}</span>
        </label>
      </div>

      {error && <p className="text-fine font-medium text-accent">{error}</p>}

      <button
        type="submit"
        disabled={!canSubmit}
        className="ds-press inline-flex min-h-[56px] items-center justify-center self-start rounded-full bg-accent px-8 text-fine font-medium text-paper hover:bg-accent-lift disabled:opacity-50"
      >
        {loading ? t('joining') : t('applyCta')}
      </button>

      <p className="text-fine text-on-paper-muted">{t('applyNote')}</p>
    </form>
  );
}
