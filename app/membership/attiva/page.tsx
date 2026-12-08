import { getTranslations } from 'next-intl/server';

import { Chapter, Statement } from '@/components/ui/Chapter';
import { MembershipPay } from '@/components/ui/MembershipPay';
import { Section } from '@/components/ui/Section';
import { SiteFooter } from '@/components/ui/SiteFooter';
import { SiteNav } from '@/components/ui/SiteNav';

/**
 * Dove porta la mail dell'accettazione.
 *
 * L'indirizzo arriva nel collegamento, quindi la pagina si apre con la
 * casella già compilata: chi è stato accettato deve trovare un
 * pulsante, non un modulo.
 */
export async function generateMetadata() {
  const t = await getTranslations('membership');
  return { title: `${t('payHeading')} | Vivo Wine Club` };
}

export default async function MembershipPayPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const t = await getTranslations('membership');

  return (
    <>
      <SiteNav />
      <main className="ds bg-paper text-on-paper">
        <Section bleed width="full" tight className="pt-band">
          <Chapter as="h1" lines={['Welcome']} accent={[0, 0]} />
        </Section>
        <Section className="pt-0">
          <div className="max-w-[560px]">
            <Statement align="left" className="max-w-[14ch]">
              {t('payHeading')}
            </Statement>
            <div className="mt-10">
              <MembershipPay email={(e ?? '').trim()} />
            </div>
          </div>
        </Section>
      </main>
      <SiteFooter />
    </>
  );
}
