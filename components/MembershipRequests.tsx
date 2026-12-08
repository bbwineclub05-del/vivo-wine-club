'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  ActionButton,
  EmptyState,
  FilterPills,
  PageHead,
  SearchField,
  StatusPill,
  Toolbar,
} from '@/components/admin/ui';
import { ageOn } from '@/lib/membership';

/**
 * Le candidature a socio, da leggere.
 *
 * È la scheda che rende vera la frase «entrano poche persone alla
 * volta». Chi compila il modulo sul sito non diventa socio: finisce
 * qui, con le sue due risposte, e la tessera nasce quando qualcuno di
 * noi premi «Accetta».
 *
 * Le risposte si leggono per esteso, senza aprire niente. È il motivo
 * per cui questa scheda esiste al posto di una tabella con una
 * colonna «motivazione» tagliata a quaranta caratteri: una
 * candidatura si decide leggendola, e quello che non si vede non si
 * legge.
 *
 * Cosa succede premendo «Accetta» lo decide il prezzo del momento:
 * finche' l'iscrizione e' gratuita la tessera nasce subito, dal 2027
 * parte solo la mail con la quota e la tessera arriva quando Stripe
 * conferma. Fino ad allora la candidatura resta qui, segnata «in
 * attesa del pagamento»: una tessera non pagata non e' un socio.
 *
 * «Metti da parte» non manda niente a nessuno. Chi non entra adesso
 * merita una risposta scritta a mano, se gliela vogliamo dare, non un
 * modulo automatico.
 */

interface Row {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  city: string | null;
  date_of_birth: string | null;
  age: number | null;
  source: string | null;
  motivation: string | null;
  experience: string | null;
  status: string;
  locale: string | null;
  decided_at: string | null;
  decided_by: string | null;
  created_at: string;
  /** La tessera che questa persona ha già, se ce l'ha. */
  member_id: string | null;
}

type Filtro = 'da-leggere' | 'accettate' | 'da-parte' | 'tutte';

function fmtDate(iso: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Gli anni: dalla data di nascita se c'è, dalla colonna se è vecchia. */
function etaDi(r: Row): string | null {
  if (r.date_of_birth) {
    const anni = ageOn(r.date_of_birth);
    if (Number.isFinite(anni)) return `${anni} anni`;
  }
  return r.age ? `${r.age} anni` : null;
}

export default function MembershipRequests({ onChanged }: { onChanged?: () => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const [query, setQuery] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('da-leggere');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const tk = session?.access_token ?? '';
      setToken(tk);
      const res = await fetch('/api/applications', { headers: { Authorization: `Bearer ${tk}` } });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Impossibile leggere le candidature.');
      setRows(json.applications ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Errore.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** Accetta: crea la tessera e manda la mail. */
  async function accetta(row: Row) {
    setBusyId(row.id);
    setMessage('');
    try {
      const res = await fetch('/api/memberships/from-application', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ applicationId: row.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Errore.');
      // Si dice anche com'è andata la mail, e se la tessera è nata o
      // se si aspetta il pagamento: creare qualcosa e non dire niente
      // dell'invio è il motivo per cui si poteva credere che una mail
      // fosse partita quando non lo era.
      setMessage(`${row.name}: ${data.avviso ?? 'fatto.'}`);
      await load();
      onChanged?.();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Errore.');
    } finally {
      setBusyId(null);
    }
  }

  /** Cambia stato e basta: nessuna mail parte da qui. */
  async function segna(row: Row, status: 'rejected' | 'pending') {
    setBusyId(row.id);
    setMessage('');
    try {
      const res = await fetch(`/api/applications/${row.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Errore.');
      setMessage(
        status === 'rejected'
          ? `${row.name} messa da parte. Non è partita nessuna mail.`
          : `${row.name} rimessa in coda.`,
      );
      await load();
      onChanged?.();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Errore.');
    } finally {
      setBusyId(null);
    }
  }

  const conti = useMemo(
    () => ({
      daLeggere: rows.filter((r) => r.status === 'pending').length,
      accettate: rows.filter((r) => r.status === 'approved').length,
      daParte: rows.filter((r) => r.status === 'rejected').length,
    }),
    [rows],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (filtro === 'da-leggere' && r.status !== 'pending') return false;
      if (filtro === 'accettate' && r.status !== 'approved') return false;
      if (filtro === 'da-parte' && r.status !== 'rejected') return false;
      if (q && !`${r.name} ${r.email} ${r.city ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, query, filtro]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      </div>
    );
  }

  return (
    <div>
      <PageHead
        title="Richieste"
        subtitle={
          conti.daLeggere === 0
            ? 'Nessuna candidatura da leggere.'
            : `${conti.daLeggere} ${conti.daLeggere === 1 ? 'candidatura' : 'candidature'} da leggere.`
        }
      />

      {message && (
        <p className="mb-5 rounded-2xl border border-rule-paper px-4 py-3 text-fine font-medium">
          {message}
        </p>
      )}

      {error ? (
        <EmptyState
          title="Non riesco a leggere le candidature"
          body={error}
          action={<ActionButton onClick={load}>Riprova</ActionButton>}
        />
      ) : (
        <>
          <Toolbar>
            <SearchField value={query} onChange={setQuery} placeholder="Cerca nome, email o città" />
            <FilterPills<Filtro>
              value={filtro}
              onChange={setFiltro}
              options={[
                { value: 'da-leggere', label: 'Da leggere', count: conti.daLeggere },
                { value: 'accettate', label: 'Accettate', count: conti.accettate },
                { value: 'da-parte', label: 'Da parte', count: conti.daParte },
                { value: 'tutte', label: 'Tutte', count: rows.length },
              ]}
            />
          </Toolbar>

          {visible.length === 0 ? (
            <EmptyState
              title="Niente qui"
              body="Quando qualcuno si candida dal sito, la trovi in questa scheda."
            />
          ) : (
            <div className="mt-5 flex flex-col gap-3">
              {visible.map((r) => {
                const busy = busyId === r.id;
                const eta = etaDi(r);
                return (
                  <article key={r.id} className="rounded-2xl border border-rule-paper p-4 sm:p-5">
                    <header className="flex flex-wrap items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-body font-medium">{r.name}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-fine text-on-paper-muted">
                          <a href={`mailto:${r.email}`} className="underline">
                            {r.email}
                          </a>
                          {r.phone && <span>{r.phone}</span>}
                          {r.city && <span>{r.city}</span>}
                          {eta && <span>{eta}</span>}
                          {r.source && <span>da {r.source}</span>}
                          {r.locale && <span>{r.locale.toUpperCase()}</span>}
                          <span>{fmtDate(r.created_at)}</span>
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {r.member_id && (
                          <StatusPill tone="good">
                            <Check size={13} strokeWidth={2.5} className="mr-1" />
                            {r.member_id}
                          </StatusPill>
                        )}
                        {r.status === 'rejected' && <StatusPill tone="off">Da parte</StatusPill>}
                        {r.status === 'approved' && !r.member_id && (
                          <StatusPill tone="warn">In attesa del pagamento</StatusPill>
                        )}
                      </div>
                    </header>

                    {/* Le due risposte, per esteso: è quello che si
                        deve leggere per decidere. */}
                    {(r.motivation || r.experience) && (
                      <div className="mt-4 flex flex-col gap-4 border-t border-rule-paper pt-4">
                        {r.motivation && (
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-on-paper-muted">
                              Perché VIVO
                            </p>
                            <p className="mt-1.5 whitespace-pre-wrap text-body leading-relaxed">
                              {r.motivation}
                            </p>
                          </div>
                        )}
                        {r.experience && (
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-on-paper-muted">
                              Rapporto con il vino
                            </p>
                            <p className="mt-1.5 whitespace-pre-wrap text-body leading-relaxed">
                              {r.experience}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    <footer className="mt-4 flex flex-wrap items-center gap-2 border-t border-rule-paper pt-4">
                      {r.member_id ? (
                        <p className="text-fine text-on-paper-muted">
                          Ha la tessera {r.member_id}.
                        </p>
                      ) : (
                        <>
                          {/* Su una candidatura gia' accettata il
                              pulsante cambia mestiere: la tessera non
                              c'e' perche' deve ancora pagare, e
                              ripremerlo gli rimanda il conto. */}
                          <ActionButton onClick={() => accetta(r)} disabled={busy}>
                            {busy
                              ? 'Un attimo…'
                              : r.status === 'approved'
                                ? 'Rimanda la mail del pagamento'
                                : 'Accetta come socio'}
                          </ActionButton>
                          {r.status === 'rejected' ? (
                            <ActionButton
                              variant="quiet"
                              onClick={() => segna(r, 'pending')}
                              disabled={busy}
                            >
                              Rimetti in coda
                            </ActionButton>
                          ) : (
                            <ActionButton
                              variant="quiet"
                              onClick={() => segna(r, 'rejected')}
                              disabled={busy}
                            >
                              Metti da parte
                            </ActionButton>
                          )}
                        </>
                      )}
                      {r.decided_at && (
                        <span className="text-fine text-on-paper-muted">
                          {fmtDate(r.decided_at)}
                          {r.decided_by ? `, ${r.decided_by}` : ''}
                        </span>
                      )}
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
