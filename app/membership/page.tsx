import { getTranslations } from 'next-intl/server';

import { FREE_UNTIL, daysBetween, today } from '@/lib/membership';

import { Chapter, Statement } from '@/components/ui/Chapter';
import { MembershipForm } from '@/components/ui/MembershipForm';
import { MembershipValue } from '@/components/ui/MembershipValue';
import { Section } from '@/components/ui/Section';
import { SiteFooter } from '@/components/ui/SiteFooter';
import { SiteNav } from '@/components/ui/SiteNav';

export async function generateMetadata() {
  const t = await getTranslations('membership');
  return { title: `${t('heading')} | Vivo Wine Club`, description: t('subtitle') };
}

export default async function MembershipPage() {
  const t = await getTranslations('membership');

  /* Il terzo passaggio parla di soldi, e oggi di soldi non se ne
     parla: fino al 31 dicembre la tessera non si paga. La frase la
     sceglie il calendario, cosi' il primo gennaio cambia da sola
     invece di restare li' a promettere una cosa che non e' piu' vera. */
  const gratis = daysBetween(today(), FREE_UNTIL) >= 0;

  return (
    <>
      <SiteNav />

      <main className="ds bg-paper text-on-paper">
        <Section bleed width="full" tight className="pt-band">
          <Chapter as="h1" lines={['Join']} accent={[0, 0]} />
        </Section>

        {/* Prima cosa si prende, poi si chiede chi sei. Il modulo da
            solo chiedeva i dati senza aver mai detto cosa si compra. */}
        <Section className="pt-0">
          <p className="text-fine uppercase tracking-[0.22em] text-accent">{t('valueEyebrow')}</p>
          <Statement align="left" className="mt-5 max-w-[16ch]">
            {t('valueStatement')}
          </Statement>
          <p className="mt-8 max-w-[56ch] text-lead text-on-paper-muted">{t('valueLead')}</p>
        </Section>

        <Section tight ground="paper-soft">
          <MembershipValue />
        </Section>

        {/* Come si entra.
            Da quando in mezzo c'e' una candidatura, la pagina deve
            dirlo prima del modulo: chi arriva qui si aspetta di
            pagare e uscire socio, e scoprire a meta' del modulo che
            c'e' una lettura in mezzo sembrerebbe un intoppo invece di
            una scelta. Tre passaggi, uno solo dei quali suo. */}
        <Section tight>
          <p className="text-fine uppercase tracking-[0.22em] text-accent">{t('howEyebrow')}</p>
          <ol className="mt-10 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <li key={n} className="border-t border-rule-paper pt-5">
                <span className="ds-display block text-[34px] leading-none tracking-[-0.02em] text-accent">
                  {`0${n}`}
                </span>
                <h3 className="mt-4 text-subtitle font-medium">{t(`howStep${n}Title`)}</h3>
                <p className="mt-2 max-w-[34ch] text-body text-on-paper-muted">
                  {n === 3 ? t(gratis ? 'howStep3BodyFree' : 'howStep3BodyPaid') : t(`howStep${n}Body`)}
                </p>
              </li>
            ))}
          </ol>
        </Section>

        {/* Il prezzo e' gia' scritto qui sopra: qui basta il titolo,
            e il modulo lo ripete una volta sola accanto al pulsante. */}
        <Section id="iscrizione">
          <div className="max-w-[640px]">
            <Statement align="left" className="max-w-[12ch]">
              {t('heading')}
            </Statement>

            <div className="mt-12">
              <MembershipForm />
            </div>
          </div>
        </Section>
      </main>

      <SiteFooter />
    </>
  );
}
