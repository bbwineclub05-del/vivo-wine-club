/**
 * Cosa dà la tessera, nelle tre lingue del club.
 *
 * Scritto una volta sola e letto dall'area del socio e dalle mail,
 * perché la stessa promessa non finisca raccontata in tre modi
 * diversi in tre posti. Sono promesse: vanno cambiate qui quando
 * cambiano nella realtà.
 */

export type BenefitLocale = 'it' | 'en' | 'fr';

export interface Benefit {
  id: string;
  title: string;
  body: string;
  icon:
    | 'grapes' | 'ticket' | 'lock' | 'map' | 'shirt' | 'percent' | 'star'
    | 'home' | 'plane' | 'gift' | 'mic' | 'briefcase' | 'users';
}

const ICONE: Record<string, Benefit['icon']> = {
  serate: 'ticket',
  cantine: 'grapes',
  viaggi: 'plane',
  talk: 'mic',
  persone: 'users',
  carriera: 'briefcase',
  sconti: 'percent',
  selection: 'star',
};

/**
 * Erano nove, e tre o quattro dicevano la stessa cosa con parole
 * diverse: "serate solo per soci" ed "eventi VIVO" sono la stessa
 * serata guardata due volte, "visite in cantina" e "la mappa delle
 * cantine" sono lo stesso posto, "sconto sullo shop" e "rete di
 * sconti" sono lo stesso sconto. Nove voci non sono piu' generose di
 * cinque: sono cinque promesse annacquate, e chi legge se ne
 * accorge.
 *
 * Adesso sono cinque, ognuna con dentro quello che prima stava
 * sparso in due o tre righe.
 */
const TESTI: Record<BenefitLocale, Record<string, { title: string; body: string }>> = {
  it: {
    serate:    {
      title: 'Le serate del club',
      body: 'Quasi tutte sono riservate ai soci: wine party, lounge e le cene a porte chiuse alla Maison. Tu entri gratis o a prezzo riservato.',
    },
    cantine:   {
      title: 'Le cantine',
      body: 'Visite a Barolo, Bolgheri, Franciacorta, Bordeaux. E la mappa con i contatti, per prenotare da parte del club anche quando vai per conto tuo.',
    },
    viaggi:    {
      title: 'I viaggi',
      body: 'Qualche giorno in un territorio del vino, in gruppo. Si parte in pochi e si torna amici.',
    },
    talk:      {
      title: 'I wine talk',
      body: 'Incontri con chi il vino lo fa e lo vende: produttori, distributori, importatori, direttori commerciali, buyer, wine tech, fino a chi disegna i bicchieri. Si ascolta, e c’è spazio per fare domande.',
    },
    persone:   {
      title: 'Le persone che incontri',
      body: 'Un giro giovane, dentro e fuori dal settore: chi nel vino ci lavora già e chi ci viene solo per bere bene. Si entra da soci e si esce con dei numeri in rubrica e qualche amico.',
    },
    carriera:  {
      title: 'Una scorciatoia nel vino',
      body: 'Nel vino si entra conoscendo qualcuno. Il club ti mette nella stanza giusta, con le aziende e le esperienze che pesano su un curriculum, e le posizioni aperte le senti prima che vengano pubblicate.',
    },
    sconti:    {
      title: 'Gli sconti',
      body: 'Enoteche e cantine convenzionate, e il tuo codice su tutto quello che produciamo.',
    },
    selection: {
      title: 'VIVO Selection',
      body: 'Le bottiglie che beviamo noi, con scritto dove si trovano e quanto costano. La vedono solo i soci.',
    },
  },
  en: {
    serate:    {
      title: 'The club nights',
      body: 'Nearly all of them are members-only: wine parties, lounges and the closed-door dinners at the Maison. You get in free or at a members’ price.',
    },
    cantine:   {
      title: 'The wineries',
      body: 'Visits to Barolo, Bolgheri, Franciacorta, Bordeaux. Plus the map with the contacts, so you book as the club even when you go on your own.',
    },
    viaggi:    {
      title: 'The trips',
      body: 'A few days in a wine country, as a group. You leave as a handful of people and come back friends.',
    },
    talk:      {
      title: 'The wine talks',
      body: 'Meet the people who make wine and sell it: producers, distributors, importers, sales directors, buyers, wine tech, down to the people who design the glasses. You listen, and there is room to ask.',
    },
    persone:   {
      title: 'The people you meet',
      body: 'A young crowd, inside the trade and outside it: people who already work in wine and people who just come to drink well. You join as a member and leave with numbers in your phone and a few friends.',
    },
    carriera:  {
      title: 'A shortcut into wine',
      body: 'Wine is a business you get into by knowing someone. The club puts you in the right room, with the companies and the experiences that count on a CV, and you hear about an opening before it is posted.',
    },
    sconti:    {
      title: 'The discounts',
      body: 'Partner wine shops and estates, and your own code on everything we make.',
    },
    selection: {
      title: 'VIVO Selection',
      body: 'The bottles we drink, with where to find them and what they cost. Members only.',
    },
  },
  fr: {
    serate:    {
      title: 'Les soirées du club',
      body: 'Presque toutes sont réservées aux membres : wine parties, lounges et les dîners à huis clos à la Maison. Tu entres gratuitement ou au tarif membre.',
    },
    cantine:   {
      title: 'Les domaines',
      body: 'Visites à Barolo, Bolgheri, Franciacorta, Bordeaux. Et la carte avec les contacts, pour réserver de la part du club même quand tu y vas seul.',
    },
    viaggi:    {
      title: 'Les voyages',
      body: 'Quelques jours dans une région du vin, en groupe. On part à quelques-uns et on rentre amis.',
    },
    talk:      {
      title: 'Les wine talks',
      body: 'Des rencontres avec celles et ceux qui font le vin et le vendent : producteurs, distributeurs, importateurs, directeurs commerciaux, acheteurs, wine tech, jusqu’aux fabricants de verres. On écoute, et il y a de la place pour poser des questions.',
    },
    persone:   {
      title: 'Les gens que tu rencontres',
      body: 'Une bande jeune, dans le métier et en dehors : celles et ceux qui travaillent déjà dans le vin et celles et ceux qui viennent simplement bien boire. On arrive membre, on repart avec des numéros dans le téléphone et quelques amis.',
    },
    carriera:  {
      title: 'Un raccourci dans le vin',
      body: 'Dans le vin, on entre en connaissant quelqu’un. Le club te met dans la bonne salle, avec les maisons et les expériences qui comptent sur un CV, et tu entends parler d’un poste avant qu’il ne soit publié.',
    },
    sconti:    {
      title: 'Les remises',
      body: 'Cavistes et domaines partenaires, et ton code sur tout ce que nous produisons.',
    },
    selection: {
      title: 'VIVO Selection',
      body: 'Les bouteilles que nous buvons, avec où les trouver et à quel prix. Réservée aux membres.',
    },
  },
};

/**
 * L'ordine in cui si leggono: prima quello per cui uno si iscrive
 * davvero, le serate, le cantine, i viaggi. Poi i wine talk e le
 * persone che si conoscono, che non fanno iscrivere nessuno al primo
 * sguardo ma sono quello che resta dopo un anno di tessera. In fondo
 * le cose che contano e non fanno alzare nessuno dal divano.
 *
 * Da cinque a otto, e non e' un ritorno alle nove di prima: quelle
 * erano la stessa promessa detta tre volte. Qui invece "chi
 * conosci" ne diceva due in una riga sola, le persone che incontri
 * e quello che quelle persone diventano per il tuo lavoro, e chi
 * leggeva ne sentiva una. Sono due cose diverse: la prima la trovi
 * la sera stessa, la seconda dopo un anno.
 *
 * Quello che arriva a casa quando ci si iscrive non e' scritto da
 * nessuna parte, ed e' voluto: una sorpresa annunciata non e' piu'
 * una sorpresa.
 */
const ORDINE = ['serate', 'cantine', 'viaggi', 'talk', 'persone', 'carriera', 'sconti', 'selection'] as const;

export function benefitsFor(locale: string | null | undefined): Benefit[] {
  const l: BenefitLocale = locale === 'en' || locale === 'fr' ? locale : 'it';
  return ORDINE.map((id) => ({ id, icon: ICONE[id], ...TESTI[l][id] }));
}

/** Le voci in italiano: l'area riservata e quella del socio parlano italiano. */
export const BENEFITS = benefitsFor('it');

/* ── I quattro motivi, per chi non e' ancora socio ────────────────── */

/**
 * Le sette voci qui sopra sono l'inventario della tessera: le legge
 * chi ce l'ha gia', nell'area del socio e nelle mail. Chi invece sta
 * decidendo se prenderla non vuole un inventario, vuole sapere
 * perche'. Sette righe lette da fuori sembrano un elenco di
 * servizi; quattro dicono una cosa sola ciascuna e si ricordano.
 *
 * Non sono sette promesse tagliate a quattro: le visite in cantina
 * stanno dentro agli eventi perche' sono una serata anche quelle, e
 * sconti e Selection non fanno iscrivere nessuno, li si scopre dopo.
 * Quello che si guadagna sono le due cose che la tessera fa davvero
 * e che l'elenco di prima non diceva: le persone che incontri e
 * quello che diventano per il tuo lavoro.
 *
 * Le foto non sono decorazione: una serata si capisce guardandola,
 * e una pagina di soli titoli su sfondo chiaro si legge come un
 * listino. Sono gia' ritagliate 4:3 e convertite, cosi' il browser
 * non ridimensiona mezzo megabyte per scheda.
 */
export interface Motivo {
  id: string;
  title: string;
  body: string;
  /** La foto, gia' tagliata in 4:3 dentro `public/vantaggi`. */
  foto: string;
  /** Cosa si vede, per chi la pagina se la fa leggere. */
  alt: string;
}

const FOTO: Record<string, { foto: string; alt: Record<BenefitLocale, string> }> = {
  eventi: {
    foto: '/vantaggi/eventi.webp',
    alt: {
      it: 'Gente davanti al locale durante una serata del club',
      en: 'People outside the venue during a club night',
      fr: 'Des gens devant le lieu pendant une soirée du club',
    },
  },
  talk: {
    foto: '/vantaggi/talk.webp',
    alt: {
      it: 'Tre persone che parlano nel cortile di una cantina',
      en: 'Three people talking in the courtyard of an estate',
      fr: 'Trois personnes qui discutent dans la cour d’un domaine',
    },
  },
  persone: {
    foto: '/vantaggi/persone.webp',
    alt: {
      it: 'Quattro soci con due bottiglie in mano in enoteca',
      en: 'Four members holding two bottles in a wine shop',
      fr: 'Quatre membres avec deux bouteilles dans une cave',
    },
  },
  carriera: {
    foto: '/vantaggi/carriera.webp',
    alt: {
      it: 'Una sala piena di ragazzi a una serata del club',
      en: 'A room full of young people at a club night',
      fr: 'Une salle pleine de jeunes lors d’une soirée du club',
    },
  },
};

const MOTIVI: Record<BenefitLocale, Record<string, { title: string; body: string }>> = {
  it: {
    eventi: {
      title: 'Eventi esclusivi',
      body: 'Wine party, lounge con i produttori e visite in cantine che al pubblico non aprono. Quasi tutto è riservato ai soci: entri gratis o a prezzo riservato.',
    },
    talk: {
      title: 'Wine talk',
      body: 'Incontri con chi il vino lo fa e lo vende: produttori, distributori, importatori, direttori commerciali, buyer, wine tech, fino a chi disegna i bicchieri. Si ascolta e si fanno domande.',
    },
    persone: {
      title: 'Le persone che incontri',
      body: 'Un giro giovane, dentro e fuori dal settore: chi nel vino ci lavora già e chi ci viene solo per bere bene. Si entra da soci e si esce con dei numeri in rubrica e qualche amico.',
    },
    carriera: {
      title: 'Una scorciatoia nel vino',
      body: 'Nel vino si entra conoscendo qualcuno. Il club ti mette nella stanza giusta, con le aziende e le esperienze che pesano su un curriculum, e le posizioni aperte le senti prima che vengano pubblicate.',
    },
  },
  en: {
    eventi: {
      title: 'Members-only events',
      body: 'Wine parties, lounges with the producers, visits to estates that never open to the public. Nearly all of it is for members: you get in free or at a members’ price.',
    },
    talk: {
      title: 'Wine talks',
      body: 'Meet the people who make wine and sell it: producers, distributors, importers, sales directors, buyers, wine tech, down to the people who design the glasses. You listen, and you ask.',
    },
    persone: {
      title: 'The people you meet',
      body: 'A young crowd, inside the trade and outside it: people who already work in wine and people who just come to drink well. You join as a member and leave with numbers in your phone and a few friends.',
    },
    carriera: {
      title: 'A shortcut into wine',
      body: 'Wine is a business you get into by knowing someone. The club puts you in the right room, with the companies and the experiences that count on a CV, and you hear about an opening before it is posted.',
    },
  },
  fr: {
    eventi: {
      title: 'Événements exclusifs',
      body: 'Wine parties, lounges avec les producteurs, visites de domaines fermés au public. Presque tout est réservé aux membres : tu entres gratuitement ou au tarif membre.',
    },
    talk: {
      title: 'Wine talks',
      body: 'Des rencontres avec celles et ceux qui font le vin et le vendent : producteurs, distributeurs, importateurs, directeurs commerciaux, acheteurs, wine tech, jusqu’aux fabricants de verres. On écoute, et on pose des questions.',
    },
    persone: {
      title: 'Les gens que tu rencontres',
      body: 'Une bande jeune, dans le métier et en dehors : celles et ceux qui travaillent déjà dans le vin et celles et ceux qui viennent simplement bien boire. On arrive membre, on repart avec des numéros dans le téléphone et quelques amis.',
    },
    carriera: {
      title: 'Un raccourci dans le vin',
      body: 'Dans le vin, on entre en connaissant quelqu’un. Le club te met dans la bonne salle, avec les maisons et les expériences qui comptent sur un CV, et tu entends parler d’un poste avant qu’il ne soit publié.',
    },
  },
};

/** L'ordine: prima quello che si vede, poi quello che resta. */
const ORDINE_MOTIVI = ['eventi', 'talk', 'persone', 'carriera'] as const;

export function motiviFor(locale: string | null | undefined): Motivo[] {
  const l: BenefitLocale = locale === 'en' || locale === 'fr' ? locale : 'it';
  return ORDINE_MOTIVI.map((id) => ({
    id,
    foto: FOTO[id].foto,
    alt: FOTO[id].alt[l],
    ...MOTIVI[l][id],
  }));
}

/* ── I tre punti della home ───────────────────────────────────────── */

/**
 * Le nove voci qui sopra rispondono a chi sta per pagare. In home no:
 * li' si decide solo se vale la pena cliccare, e nove righe lette di
 * sfuggita non decidono niente. Tre si ricordano.
 *
 * Stanno nello stesso file delle altre perche' sono la stessa
 * promessa detta piu' corta, e se una cambia devono cambiare
 * entrambe: due file diversi diventano due promesse diverse.
 */
const SINTESI: Record<BenefitLocale, { title: string; body: string }[]> = {
  it: [
    { title: 'Eventi esclusivi', body: 'Serate riservate ai soci, in Italia e in Francia.' },
    { title: 'Viaggi in cantina', body: 'Le migliori cantine fra Francia e Italia, scelte da noi.' },
    { title: 'Sconti esclusivi', body: 'Enoteche e cantine convenzionate, e tutto il nostro shop.' },
  ],
  en: [
    { title: 'Members-only events', body: 'Nights for members, in Italy and France.' },
    { title: 'Winery trips', body: 'The best estates in France and Italy, picked by us.' },
    { title: 'Members-only discounts', body: 'Partner wine shops and estates, and everything we make.' },
  ],
  fr: [
    { title: 'Événements exclusifs', body: 'Des soirées réservées aux membres, en Italie et en France.' },
    { title: 'Voyages dans les domaines', body: 'Les meilleurs domaines de France et d’Italie, choisis par nous.' },
    { title: 'Remises exclusives', body: 'Cavistes et domaines partenaires, et tout notre shop.' },
  ],
};

export function sintesiFor(locale: string | null | undefined) {
  const l: BenefitLocale = locale === 'en' || locale === 'fr' ? locale : 'it';
  return SINTESI[l];
}
