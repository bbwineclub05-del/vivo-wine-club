/**
 * Mandare un messaggio WhatsApp, attraverso Kapso.
 *
 * WhatsApp non lascia scrivere per primi: fuori dalla finestra di
 * ventiquattro ore da un messaggio della persona si puo' mandare solo
 * un modello approvato da Meta, con il testo fisso e poche variabili.
 * Per questo qui non c'e' un `mandaTesto`: c'e' solo `mandaModello`.
 *
 * Non lancia mai. Un biglietto pagato e una task assegnata valgono
 * piu' di una notifica: se WhatsApp e' spento, non configurato, o
 * risponde male, questa funzione lo scrive nei log e torna indietro.
 * Chi la chiama non deve nemmeno avvolgerla in un try.
 */

const BASE = process.env.KAPSO_API_BASE_URL ?? 'https://api.kapso.ai';
const VERSIONE_META = process.env.META_GRAPH_VERSION ?? 'v24.0';

/** I modelli approvati, con le variabili che si aspettano. */
export const MODELLI = {
  taskAssegnata: 'vivo_task_assegnata',
  bigliettoConfermato: 'vivo_biglietto_confermato',
} as const;

export interface EsitoInvio {
  inviato: boolean;
  /** Perche' no, quando no: finisce nei log, non davanti a nessuno. */
  motivo?: string;
  messageId?: string;
}

/**
 * Il numero in forma internazionale, o niente.
 *
 * Meta vuole il prefisso del Paese. Chi compila un modulo spesso lo
 * omette, e indovinarlo e' un azzardo: `06 12 34 56 78` e' un
 * cellulare francese, ma `06 1234 5678` potrebbe essere un fisso
 * italiano. Qui si indovina una cosa sola, il cellulare italiano a
 * dieci cifre che comincia per 3, perche' quello non e' ambiguo. Per
 * tutto il resto si torna `null` e non si manda niente: un messaggio
 * al numero sbagliato e' peggio di un messaggio non mandato.
 */
export function numeroWhatsApp(grezzo: string | null | undefined): string | null {
  if (!grezzo) return null;
  const pulito = grezzo.trim().replace(/[\s().-]/g, '');

  if (pulito.startsWith('+')) {
    const cifre = pulito.slice(1).replace(/\D/g, '');
    return cifre.length >= 8 && cifre.length <= 15 ? cifre : null;
  }
  if (pulito.startsWith('00')) {
    const cifre = pulito.slice(2).replace(/\D/g, '');
    return cifre.length >= 8 && cifre.length <= 15 ? cifre : null;
  }

  const cifre = pulito.replace(/\D/g, '');
  // Cellulare italiano senza prefisso: dieci cifre che iniziano per 3.
  if (cifre.length === 10 && cifre.startsWith('3')) return `39${cifre}`;

  return null;
}

/** Una variabile del modello: il nome che ha nel testo e il suo valore. */
export interface Variabile {
  nome: string;
  valore: string;
}

/**
 * Manda un modello approvato.
 *
 * `bottoneUrl` e' il pezzo finale dell'indirizzo del pulsante, quando
 * il modello ne ha uno con una variabile: nel modello del biglietto
 * e' lo slug dell'evento.
 */
export async function mandaModello(opzioni: {
  a: string | null | undefined;
  modello: string;
  lingua: string;
  variabili: Variabile[];
  bottoneUrl?: string;
  /** Compare nei log davanti a ogni riga, per ritrovarla. */
  tag?: string;
}): Promise<EsitoInvio> {
  const { modello, lingua, variabili, bottoneUrl } = opzioni;
  const tag = opzioni.tag ?? '[whatsapp]';

  const chiave = process.env.KAPSO_API_KEY;
  const numeroMittente = process.env.KAPSO_PHONE_NUMBER_ID;
  if (!chiave || !numeroMittente) {
    console.log(`${tag} saltato: KAPSO_API_KEY o KAPSO_PHONE_NUMBER_ID non impostati`);
    return { inviato: false, motivo: 'non configurato' };
  }

  const a = numeroWhatsApp(opzioni.a);
  if (!a) {
    console.log(`${tag} saltato: numero assente o non riconoscibile`);
    return { inviato: false, motivo: 'numero non valido' };
  }

  const componenti: unknown[] = [];
  if (variabili.length > 0) {
    componenti.push({
      type: 'body',
      parameters: variabili.map((v) => ({
        type: 'text',
        parameter_name: v.nome,
        text: v.valore,
      })),
    });
  }
  if (bottoneUrl) {
    componenti.push({
      type: 'button',
      sub_type: 'url',
      index: '0',
      parameters: [{ type: 'text', text: bottoneUrl }],
    });
  }

  try {
    const risposta = await fetch(
      `${BASE}/meta/whatsapp/${VERSIONE_META}/${numeroMittente}/messages`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': chiave },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: a,
          type: 'template',
          template: {
            name: modello,
            language: { code: lingua },
            ...(componenti.length > 0 ? { components: componenti } : {}),
          },
        }),
      },
    );

    const corpo = await risposta.json().catch(() => ({}));
    if (!risposta.ok) {
      /* L'errore di Meta arriva annidato e il messaggio in chiaro sta
         in `error_user_msg`: e' quello che dice davvero cosa non va,
         mentre `message` ripete "Invalid parameter". */
      const err = (corpo as { error?: { error_user_msg?: string; message?: string } }).error;
      const perche = err?.error_user_msg ?? err?.message ?? `HTTP ${risposta.status}`;
      console.error(`${tag} non inviato: ${perche}`);
      return { inviato: false, motivo: perche };
    }

    const id = (corpo as { messages?: { id?: string }[] }).messages?.[0]?.id;
    console.log(`${tag} inviato${id ? ` — ${id}` : ''}`);
    return { inviato: true, messageId: id };
  } catch (e) {
    console.error(`${tag} non inviato:`, e instanceof Error ? e.message : e);
    return { inviato: false, motivo: 'rete' };
  }
}
