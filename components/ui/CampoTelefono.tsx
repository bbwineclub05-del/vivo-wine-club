'use client';

import { useLocale } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

import { BandieraPaese } from '@/components/ui/BandieraPaese';
import {
  componiNumero,
  dividiNumero,
  PREFISSI,
  prefissoPerLingua,
  type Prefisso,
} from '@/lib/prefissi';

/**
 * Il campo del telefono, con il Paese davanti.
 *
 * Verso fuori resta quello di prima: una stringa sola, nella forma
 * `+39 333 1234567`. Chi lo usa non cambia niente di come salva o
 * controlla il numero — cambia solo come lo si scrive.
 *
 * Non e' una `select` di sistema: dentro una `option` ci sta solo
 * testo, e il testo di una bandiera e' un'emoji, cioe' una figura
 * diversa su ogni computer e assente su parecchi Windows. Qui la
 * tendina e' la stessa di quella della lingua in cima alla pagina:
 * un pulsante, un elenco, le bandiere disegnate.
 *
 * Il Paese e' proposto in base alla lingua della pagina, non
 * indovinato dal numero: indovinarlo vuol dire sbagliarlo, e un
 * prefisso sbagliato e' peggio di uno mancante perche' sembra giusto.
 */
export function CampoTelefono({
  value,
  onChange,
  id,
  required = false,
  className = '',
  ariaInvalid,
  placeholder = '333 1234567',
}: {
  value: string;
  onChange: (valore: string) => void;
  id?: string;
  required?: boolean;
  /** Le classi del riquadro: quelle degli altri campi del modulo. */
  className?: string;
  ariaInvalid?: boolean;
  placeholder?: string;
}) {
  const locale = useLocale();
  const predefinito = useMemo(() => prefissoPerLingua(locale), [locale]);

  /* Il prefisso vive qui, la parte locale no: quella sta nel valore
     del modulo. Tenerne una copia dentro il componente vorrebbe dire
     due verita' diverse sullo stesso numero, e un campo che non si
     svuota quando il modulo si svuota. */
  const [prefisso, setPrefisso] = useState<Prefisso>(() => dividiNumero(value, predefinito).prefisso);
  const parteLocale = dividiNumero(value, prefisso).locale;

  const [aperta, setAperta] = useState(false);
  const guscio = useRef<HTMLDivElement>(null);

  /* Si chiude cliccando fuori o con Esc, come il selettore della
     lingua: una tendina che resta aperta mentre si compila il resto
     del modulo copre i campi sotto. */
  useEffect(() => {
    if (!aperta) return;
    function fuori(e: MouseEvent) {
      if (guscio.current && !guscio.current.contains(e.target as Node)) setAperta(false);
    }
    function tasto(e: KeyboardEvent) {
      if (e.key === 'Escape') setAperta(false);
    }
    document.addEventListener('mousedown', fuori);
    document.addEventListener('keydown', tasto);
    return () => {
      document.removeEventListener('mousedown', fuori);
      document.removeEventListener('keydown', tasto);
    };
  }, [aperta]);

  function scegli(p: Prefisso) {
    setPrefisso(p);
    setAperta(false);
    /* Se un numero c'e' gia', cambia solo il prefisso: chi si accorge
       adesso di dover mettere +33 non deve riscriverlo. */
    if (parteLocale) onChange(componiNumero(p, parteLocale));
  }

  return (
    <div ref={guscio} className="relative">
      {/* Le classi del riquadro arrivano dal modulo: e' lo stesso
          degli altri campi. Qui si aggiunge `focus-within`, perche'
          adesso dentro ci sono due comandi e il bordo deve accendersi
          per tutti e due. */}
      <div
        className={`flex items-center gap-2 focus-within:border-accent/50 ${className}`}
      >
        <button
          type="button"
          onClick={() => setAperta((v) => !v)}
          aria-haspopup="listbox"
          aria-expanded={aperta}
          aria-label={`Prefisso internazionale: ${prefisso.nome} ${prefisso.prefisso}`}
          className="ds-press -my-1 flex shrink-0 items-center gap-1.5 rounded-full py-1 pr-1 text-body text-on-paper"
        >
          <BandieraPaese iso={prefisso.iso} size={18} />
          <span className="ds-numeric">{prefisso.prefisso}</span>
          <ChevronDown
            size={14}
            strokeWidth={2}
            className={`text-on-paper-muted transition-transform duration-150 ${aperta ? 'rotate-180' : ''}`}
          />
        </button>

        <span aria-hidden="true" className="h-5 w-px shrink-0 bg-rule-paper" />

        <input
          id={id}
          type="tel"
          required={required}
          value={parteLocale}
          onChange={(e) => onChange(componiNumero(prefisso, e.target.value))}
          placeholder={placeholder}
          autoComplete="tel-national"
          aria-invalid={ariaInvalid || undefined}
          className="min-w-0 flex-1 bg-transparent text-body text-on-paper placeholder:text-on-paper-muted/60 focus:outline-none [font-size:16px]"
        />
      </div>

      {aperta && (
        /* Sopra tutto e con l'altezza limitata: quaranta Paesi non
           stanno in uno schermo, e la tendina non deve spingere in
           basso il resto del modulo. */
        <ul
          role="listbox"
          aria-label="Prefisso internazionale"
          className="absolute left-0 top-[calc(100%+6px)] z-50 max-h-[280px] w-[17rem] overflow-y-auto overscroll-contain rounded-2xl border border-rule-paper bg-paper py-1.5 shadow-[0_18px_40px_-16px_rgba(26,5,5,0.35)]"
        >
          {PREFISSI.map((p) => {
            const scelto = p.iso === prefisso.iso;
            return (
              <li key={p.iso}>
                <button
                  type="button"
                  role="option"
                  aria-selected={scelto}
                  onClick={() => scegli(p)}
                  className="flex min-h-[44px] w-full items-center gap-3 px-4 text-left text-body transition-colors hover:bg-paper-soft"
                >
                  <BandieraPaese iso={p.iso} size={18} />
                  <span className="min-w-0 flex-1 truncate">{p.nome}</span>
                  <span className="ds-numeric shrink-0 text-on-paper-muted">{p.prefisso}</span>
                  {scelto && <Check size={15} strokeWidth={2.2} className="shrink-0 text-accent" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
