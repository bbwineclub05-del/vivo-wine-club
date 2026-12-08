'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

/**
 * Pagare la quota dopo che la candidatura è stata accettata.
 *
 * È la pagina dove porta la mail dell'accettazione, e il collegamento
 * si porta dietro l'indirizzo: chi arriva trova la casella già
 * compilata e un pulsante. Il campo resta modificabile perché le mail
 * si girano, e a volte chi apre il collegamento è su un altro
 * dispositivo con un altro indirizzo in testa.
 *
 * La mail non porta diretto a Stripe di proposito: una sessione di
 * pagamento scade dopo poche ore, e una mail si legge quando capita.
 * Qui la sessione nasce nel momento in cui si clicca, e il prezzo lo
 * decide il server leggendo la riga della persona.
 */
const FIELD =
  'w-full rounded-2xl border border-rule-paper bg-paper px-4 py-3.5 text-body text-on-paper ' +
  'placeholder:text-on-paper-muted/60 transition-colors focus:border-accent/50 focus:outline-none [font-size:16px]';

export function MembershipPay({ email: iniziale }: { email: string }) {
  const t = useTranslations('membership');
  const [email, setEmail] = useState(iniziale);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/memberships/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 404) {
        setError(t('payNotFound'));
        return;
      }
      if (!res.ok || !data.url) throw new Error(data.error ?? t('errGeneric'));
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errGeneric'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <p className="text-lead text-on-paper-muted">{t('payBody')}</p>
      <label className="block">
        <span className="mb-2 block text-fine font-medium">{t('labelEmail')}</span>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="your@email.com"
          className={FIELD}
          autoComplete="email"
        />
      </label>
      {error && <p className="text-fine font-medium text-accent">{error}</p>}
      <button
        type="submit"
        disabled={loading || !email.includes('@')}
        className="ds-press inline-flex min-h-[56px] items-center justify-center self-start rounded-full bg-accent px-8 text-fine font-medium text-paper transition-colors hover:bg-accent-lift disabled:opacity-50"
      >
        {loading ? t('joining') : t('payCta')}
      </button>
    </form>
  );
}
