import { getTranslations } from 'next-intl/server';

import { ButtonLink } from '@/components/ui/Button';
import { Chapter } from '@/components/ui/Chapter';
import { ClubCollage } from '@/components/ui/ClubCollage';
import { ClubEvents } from '@/components/ui/ClubEvents';
import { MembershipValue } from '@/components/ui/MembershipValue';
import { Section } from '@/components/ui/Section';
import { SiteFooter } from '@/components/ui/SiteFooter';
import { SiteNav } from '@/components/ui/SiteNav';
import { homeReels } from '@/lib/home-reels';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { dbEventToEventData, type DbEvent, type EventData } from '@/lib/events';

export const dynamic = 'force-dynamic';

export default async function EventsPage() {
  const t = await getTranslations('site.club');

  // Unchanged query: published, from today, soonest first.
  let events: EventData[] = [];
  const today = new Date().toISOString().slice(0, 10);
  try {
    const supabase = getSupabaseAdmin();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase as any)
      .from('events')
      .select('*')
      .eq('published', true)
      .gte('date', today)
      .order('date', { ascending: true });

    if (!error && data) events = (data as DbEvent[]).map(dbEventToEventData);
  } catch {
    /* fall through with an empty calendar */
  }

  return (
    <>
      <SiteNav />

      <main className="ds bg-paper text-on-paper">
        <Section ground="ink" bleed width="full" tight className="pt-band">
          <Chapter as="h1" lines={['Vivo', 'Club']} accent={[1, 1]} />
        </Section>

        <Section ground="ink" className="pt-0">
          {/* Lo statement grande ("Il vino e' una scusa per vedersi")
              stava qui sopra il paragrafo. Diceva in grande quello che
              il paragrafo dice subito dopo, e costava una schermata
              prima di arrivare alle date. */}
          <div className="mx-auto max-w-[62ch] text-center">
            <p className="text-lead text-on-ink-muted">{t('body1')}</p>
          </div>
        </Section>

        {/* ── Com'e' una serata, prima di leggere le date ── */}
        <Section tight className="pb-0">
          <ClubCollage reels={homeReels()} parte={1} />
        </Section>

        {/* ── The calendar ──────────────────────────────────────
            In mezzo al mucchio di clip, non sotto: chi arriva qui
            viene per le date, e sotto tutto il collage erano due
            schermate e mezza di scorrimento. Il secondo pezzo di
            clip resta dopo, come coda. */}
        <Section id="calendar">
          <h2 className="ds-display text-title">{t('upcoming')}</h2>
          <div className="mt-10">
            <ClubEvents events={events} />
          </div>
        </Section>

        <Section tight className="pt-0">
          <ClubCollage reels={homeReels()} parte={2} />
        </Section>

        {/* I tre formati stavano qui, sotto il calendario: Wine
            Party, Wine Lounge, Winery Visit, spiegati uno per uno.
            Erano la didascalia di una cosa gia' detta — nel calendario
            ogni serata porta il suo tipo scritto in chiaro, e sopra
            c'e' il filtro con gli stessi tre nomi. Tre paragrafi per
            ripetere tre parole gia' lette due volte. */}

        {/* ── The estates ─────────────────────────────────────
            Reached from the two pages that link back to #estates. */}
        <Section id="estates" ground="ink">
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="ds-display text-title">{t('estatesTitle')}</h2>
              <p className="mt-4 max-w-[48ch] text-lead text-on-ink-muted">{t('estatesBody')}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/wineries" variant="paper" size="lg">
                {t('estatesCta')}
              </ButtonLink>
            </div>
          </div>
        </Section>

        {/* ── Cosa apre la tessera ────────────────────────────
            Il prezzo no: quello sta dove si paga, un clic sotto. */}
        <Section ground="paper-soft">
          <MembershipValue prezzo={false} />
        </Section>

        <Section>
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="ds-display text-title">{t('ctaJoin')}</h2>
              <p className="mt-4 max-w-[44ch] text-lead text-on-paper-muted">{t('body2')}</p>
            </div>
            <ButtonLink href="/membership" size="lg">
              {t('ctaJoin')}
            </ButtonLink>
          </div>
        </Section>
      </main>

      <SiteFooter />
    </>
  );
}
