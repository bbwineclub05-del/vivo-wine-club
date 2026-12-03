import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';

import { motiviFor, sintesiFor } from '@/lib/member-benefits';
import {
  FOUNDING_OFFER_CENTS, FREE_UNTIL, STANDARD_PRICE_CENTS,
} from '@/lib/membership';

/**
 * Perche' vale la pena avere la tessera.
 *
 * La pagina di iscrizione era un titolo e un modulo: chiedeva i dati
 * senza aver mai detto cosa si compra. Qui c'e' la risposta, e sta
 * sopra al modulo perche' nessuno compila un modulo per scoprire poi
 * cosa ha preso.
 *
 * Le voci non sono scritte qui: arrivano da `lib/member-benefits.ts`,
 * lo stesso posto da cui le prendono l'area del socio e le mail di
 * benvenuto. Una promessa sola, in un posto solo.
 *
 * Sono quattro schede con una foto. Prima erano sette voci in un
 * elenco numerato, e prima ancora nove in una griglia: ogni volta
 * la stessa promessa raccontata piu' lunga. Sette righe di solo
 * testo su fondo chiaro si leggono come un listino di servizi, e un
 * listino non fa venire voglia di esserci. Una serata invece si
 * capisce guardandola.
 *
 * L'inventario per intero non e' sparito: resta dove serve, cioe'
 * nell'area del socio e nelle mail, a chi la tessera ce l'ha gia'.
 *
 * Anche i prezzi arrivano dalle regole vere (`lib/membership.ts`):
 * se cambia la data dello sconto, cambia la frase, e non possono
 * dire due cose diverse.
 */


/** «30 €», «20 €»: come li scrive una persona. */
function euro(centesimi: number): string {
  return `${centesimi / 100} €`;
}

/** «31 dicembre 2026», nella lingua di chi legge. */
function giorno(iso: string, locale: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export async function MembershipValue({
  ground = 'paper',
  titolo = true,
  prezzo = true,
  sintesi = false,
}: {
  ground?: 'paper' | 'ink';
  /** Spento dove il titolo lo mette gia' la pagina attorno. */
  titolo?: boolean;
  /** Spento dove il prezzo lo dice la pagina dove si paga. */
  prezzo?: boolean;
  /**
   * Tre punti invece di nove, e del prezzo solo che oggi non si paga.
   *
   * E' la home: li' non si decide se iscriversi, si decide se andare
   * a vedere. Nove voci e tre cifre lette di sfuggita non convincono
   * nessuno, e rispondono a domande che non ci si e' ancora fatti. Il
   * racconto per intero sta una pagina piu' in la', dove serve.
   */
  sintesi?: boolean;
}) {
  const t = await getTranslations('membership');
  const locale = await getLocale();

  const scuro = ground === 'ink';
  const smorzato = scuro ? 'text-on-ink-muted' : 'text-on-paper-muted';
  const bordo = scuro ? 'border-rule-ink' : 'border-rule-paper';

  const motivi = motiviFor(locale);

  return (
    <div className="flex flex-col gap-12">
      <div>
        {titolo && <h2 className="ds-display text-title">{t('whatTitle')}</h2>}

        {sintesi ? (
          /* In home: tre righe e via. */
          <dl className={`${titolo ? 'mt-9' : ''} border-t ${bordo}`}>
            {sintesiFor(locale).map((v) => (
              <div key={v.title} className={`border-b ${bordo} py-5`}>
                <dt className="text-subtitle font-medium">{v.title}</dt>
                <dd className={`mt-1.5 text-body ${smorzato}`}>{v.body}</dd>
              </div>
            ))}
          </dl>
        ) : (
          /* Quattro schede: foto, titolo, due righe.
             Quattro in riga sul desktop, due per riga sul tablet,
             una per volta sul telefono: li' due schede affiancate
             sono larghe meno di un palmo, e un titolo di quattro
             parole dentro ci va a capo tre volte. La foto e' la
             prima cosa che si guarda e dice quello che il titolo
             poi conferma; il paragrafo sta li' per chi si e'
             fermato.
             L'altezza e' fissa in 4:3 cosi' i titoli partono tutti
             dalla stessa riga: schede di altezza diversa si leggono
             come un errore, non come un collage. */
          <ul
            className={`${titolo ? 'mt-10' : ''} grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4`}
          >
            {motivi.map((m, i) => (
              <li key={m.id}>
                <div className={`relative aspect-[4/3] overflow-hidden rounded-2xl ${scuro ? 'bg-ink-soft' : 'bg-paper-soft'}`}>
                  <Image
                    src={m.foto}
                    alt={m.alt}
                    fill
                    sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 23vw"
                    className="object-cover"
                    priority={i < 2}
                  />
                </div>
                <h3 className="mt-5 text-subtitle font-medium">{m.title}</h3>
                <p className={`mt-2 text-body ${smorzato}`}>{m.body}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {prezzo && (
      <div>
        <h2 className="ds-display text-title">{t('priceTitle')}</h2>
        <p className="ds-display mt-6 text-[clamp(2rem,5vw,3.2rem)] leading-none tracking-[-0.03em] text-accent">
          {t('priceFreeNow')}
        </p>
        <div className={`mt-5 flex max-w-[66ch] flex-col gap-3 text-body ${smorzato}`}>
          <p>{t('priceFreeUntil', { free: giorno(FREE_UNTIL, locale) })}</p>
          {/* Le cifre del rinnovo no: in home sono la risposta a una
              domanda che nessuno si e' ancora fatto, e un numero
              letto prima di sapere cosa si compra e' solo un motivo
              per non cliccare. Stanno dove ci si iscrive. */}
          {!sintesi && (
            <>
              <p>
                {t('priceRenew', {
                  offer: euro(FOUNDING_OFFER_CENTS),
                  full: euro(STANDARD_PRICE_CENTS),
                })}
              </p>
              <p>{t('priceAfter', { full: euro(STANDARD_PRICE_CENTS) })}</p>
            </>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
