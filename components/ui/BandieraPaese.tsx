/**
 * Le bandiere dei prefissi telefonici, nello stesso stile di quelle
 * della lingua: tonde, disegnate, uguali su ogni sistema.
 *
 * `Bandiera.tsx` ne disegna tre a mano perche' sono tre. Qui sono
 * quaranta, e quaranta SVG scritti a mano sarebbero quaranta
 * occasioni di sbagliare un colore. Quasi tutte pero' sono la stessa
 * figura con dati diversi: tre bande, due bande, una croce. Quelle si
 * descrivono invece di disegnarle.
 *
 * Per le poche che non si riducono a una figura — stelle, stemmi,
 * mezzelune — resta un disco con le due lettere del Paese. Non e' una
 * resa: e' la stessa forma tonda delle altre e dice a colpo d'occhio
 * di che Paese si tratta, che e' piu' di quanto faccia una bandiera
 * disegnata male.
 */

type Disegno =
  | { tipo: 'verticale'; colori: [string, string, string] }
  | { tipo: 'orizzontale'; colori: [string, string, string] }
  | { tipo: 'meta-verticale'; colori: [string, string] }
  | { tipo: 'meta-orizzontale'; colori: [string, string] }
  | { tipo: 'croce'; fondo: string; croce: string; interna?: string }
  | { tipo: 'disco'; fondo: string; disco: string }
  /* Due che non si descrivono: la banda centrale spagnola e' doppia
     delle altre, e la Union Jack non e' fatta di bande. */
  | { tipo: 'spagna' }
  | { tipo: 'union-jack' }
  | { tipo: 'stelle-strisce' };

const BIANCO = '#F4F5F0';

const PAESI: Record<string, Disegno> = {
  IT: { tipo: 'verticale', colori: ['#008C45', BIANCO, '#CD212A'] },
  FR: { tipo: 'verticale', colori: ['#000091', BIANCO, '#E1000F'] },
  BE: { tipo: 'verticale', colori: ['#2D2926', '#FAE042', '#ED2939'] },
  IE: { tipo: 'verticale', colori: ['#169B62', BIANCO, '#FF883E'] },
  RO: { tipo: 'verticale', colori: ['#002B7F', '#FCD116', '#CE1126'] },

  DE: { tipo: 'orizzontale', colori: ['#2D2926', '#DD0000', '#FFCE00'] },
  AT: { tipo: 'orizzontale', colori: ['#ED2939', BIANCO, '#ED2939'] },
  NL: { tipo: 'orizzontale', colori: ['#AE1C28', BIANCO, '#21468B'] },
  HU: { tipo: 'orizzontale', colori: ['#CE2939', BIANCO, '#477050'] },
  BG: { tipo: 'orizzontale', colori: [BIANCO, '#00966E', '#D62612'] },
  EE: { tipo: 'orizzontale', colori: ['#0072CE', '#2D2926', BIANCO] },
  LT: { tipo: 'orizzontale', colori: ['#FDB913', '#006A44', '#C1272D'] },
  LU: { tipo: 'orizzontale', colori: ['#ED2939', BIANCO, '#00A1DE'] },
  RS: { tipo: 'orizzontale', colori: ['#C6363C', '#0C4076', BIANCO] },
  ES: { tipo: 'spagna' },
  GB: { tipo: 'union-jack' },
  US: { tipo: 'stelle-strisce' },

  PL: { tipo: 'meta-orizzontale', colori: [BIANCO, '#DC143C'] },
  MC: { tipo: 'meta-orizzontale', colori: ['#CE1126', BIANCO] },
  MT: { tipo: 'meta-verticale', colori: [BIANCO, '#CF142B'] },
  PT: { tipo: 'meta-verticale', colori: ['#046A38', '#DA291C'] },

  CH: { tipo: 'croce', fondo: '#D52B1E', croce: BIANCO },
  DK: { tipo: 'croce', fondo: '#C8102E', croce: BIANCO },
  SE: { tipo: 'croce', fondo: '#006AA7', croce: '#FECC00' },
  NO: { tipo: 'croce', fondo: '#BA0C2F', croce: BIANCO, interna: '#00205B' },
  FI: { tipo: 'croce', fondo: BIANCO, croce: '#003580' },

  JP: { tipo: 'disco', fondo: BIANCO, disco: '#BC002D' },
};

/* Il cerchio lo fa il contenitore con `overflow-hidden`, come in
   `Bandiera.tsx`: cosi' non serve una `clipPath` con un id, che
   ripetuta quaranta volte nella stessa pagina sarebbe quaranta id
   uguali. */
function Guscio({ size, children }: { size: number; children: React.ReactNode }) {
  return (
    <span
      className="inline-block shrink-0 overflow-hidden rounded-full"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 60 60" width={size} height={size} className="block">
        {children}
      </svg>
    </span>
  );
}

function Figura({ d }: { d: Disegno }) {
  switch (d.tipo) {
    case 'verticale':
      return (
        <>
          <rect width="20" height="60" fill={d.colori[0]} />
          <rect x="20" width="20" height="60" fill={d.colori[1]} />
          <rect x="40" width="20" height="60" fill={d.colori[2]} />
        </>
      );
    case 'orizzontale':
      return (
        <>
          <rect width="60" height="20" fill={d.colori[0]} />
          <rect y="20" width="60" height="20" fill={d.colori[1]} />
          <rect y="40" width="60" height="20" fill={d.colori[2]} />
        </>
      );
    case 'meta-verticale':
      return (
        <>
          <rect width="30" height="60" fill={d.colori[0]} />
          <rect x="30" width="30" height="60" fill={d.colori[1]} />
        </>
      );
    case 'meta-orizzontale':
      return (
        <>
          <rect width="60" height="30" fill={d.colori[0]} />
          <rect y="30" width="60" height="30" fill={d.colori[1]} />
        </>
      );
    case 'croce':
      /* La croce nordica non e' centrata: il braccio verticale sta
         spostato a sinistra. Su un cerchio piccolo si vede, ed e'
         quello che distingue la Danimarca dalla Svizzera. */
      return (
        <>
          <rect width="60" height="60" fill={d.fondo} />
          <rect x="22" width="14" height="60" fill={d.croce} />
          <rect y="23" width="60" height="14" fill={d.croce} />
          {d.interna && (
            <>
              <rect x="26" width="6" height="60" fill={d.interna} />
              <rect y="27" width="60" height="6" fill={d.interna} />
            </>
          )}
        </>
      );
    case 'disco':
      return (
        <>
          <rect width="60" height="60" fill={d.fondo} />
          <circle cx="30" cy="30" r="17" fill={d.disco} />
        </>
      );
    case 'spagna':
      return (
        <>
          <rect width="60" height="15" fill="#AA151B" />
          <rect y="15" width="60" height="30" fill="#F1BF00" />
          <rect y="45" width="60" height="15" fill="#AA151B" />
        </>
      );
    case 'union-jack':
      /* Le stesse quattro righe di `Bandiera.tsx`: li' serve per la
         lingua inglese, qui per il prefisso +44. Ripeterle costa meno
         che esportare il disegno e legare due file che cambiano per
         ragioni diverse. */
      return (
        <>
          <rect width="60" height="60" fill="#012169" />
          <path d="M0 0 60 60M60 0 0 60" stroke="#F4F5F0" strokeWidth="12" />
          <path d="M0 0 60 60M60 0 0 60" stroke="#C8102E" strokeWidth="6" />
          <path d="M30 0V60M0 30H60" stroke="#F4F5F0" strokeWidth="18" />
          <path d="M30 0V60M0 30H60" stroke="#C8102E" strokeWidth="10" />
        </>
      );
    case 'stelle-strisce':
      /* Senza le cinquanta stelle: a diciotto pixel sarebbero una
         macchia grigia. Restano le strisce e il riquadro blu, che
         sono quello che si riconosce a quella dimensione. */
      return (
        <>
          <rect width="60" height="60" fill="#F4F5F0" />
          {[0, 2, 4, 6].map((i) => (
            <rect key={i} y={i * 8.6} width="60" height="8.6" fill="#B31942" />
          ))}
          <rect width="30" height="34" fill="#0A3161" />
        </>
      );
  }
}

/** Il ripiego: un disco con le due lettere del Paese. */
function Disco({ iso, size }: { iso: string; size: number }) {
  return (
    <Guscio size={size}>
      <rect width="60" height="60" fill="#EFE7E5" />
      <text
        x="30"
        y="39"
        textAnchor="middle"
        fontSize="27"
        fontWeight="600"
        fill="#731515"
        fontFamily="system-ui, sans-serif"
      >
        {iso}
      </text>
    </Guscio>
  );
}

export function BandieraPaese({ iso, size = 18 }: { iso: string; size?: number }) {
  const codice = iso.toUpperCase();
  const d = PAESI[codice];
  if (!d) return <Disco iso={codice} size={size} />;
  return (
    <Guscio size={size}>
      <Figura d={d} />
    </Guscio>
  );
}
