-- ─────────────────────────────────────────────────────────────────────
-- Le candidature a socio tornano vive.
--
-- Fino a ieri la tessera si comprava: si compilava il modulo e si era
-- dentro. Adesso in mezzo c'e' una lettura: chi vuole entrare scrive
-- perche', noi leggiamo, e solo dopo arriva la tessera.
--
-- Non serve una tabella nuova. `applications` e' gia' esattamente
-- questo: ha nome, contatti, data di nascita, `motivation` e
-- `experience`, i consensi. E' la tabella di quando le iscrizioni si
-- valutavano una per una, ed e' rimasta li' con dentro trentotto
-- richieste. Costruirne una gemella accanto vorrebbe dire due posti
-- in cui cercare la stessa persona.
--
-- Mancano quattro cose.
-- ─────────────────────────────────────────────────────────────────────

-- Quali sono archivio e quali sono da leggere adesso.
--
-- Il valore di base e' `true` apposta: quando questa migrazione gira,
-- tutto quello che c'e' dentro e' storia, e deve restare nella scheda
-- Archivio dov'e' sempre stato. Le candidature nuove arrivano con
-- `false` e finiscono nella scheda Richieste.
--
-- Una data di taglio nel codice avrebbe fatto la stessa cosa fino al
-- giorno in cui qualcuno la sposta di un'ora.
alter table applications add column if not exists archived boolean not null default true;

-- In che lingua stava leggendo il sito quando ha scritto. Le risposte
-- che le mandiamo (ricevuta, accettata) vanno in quella lingua: il
-- modulo e' tradotto in tre lingue, le risposte finora no perche' non
-- c'era niente da rispondere.
alter table applications add column if not exists locale text not null default 'it';

-- Quando abbiamo deciso e chi. Serve a sapere se una richiesta e'
-- ferma da dieci giorni perche' nessuno l'ha vista o perche' qualcuno
-- l'ha letta e ci sta pensando.
alter table applications add column if not exists decided_at timestamptz;
alter table applications add column if not exists decided_by text;

-- Le richieste da leggere, in ordine di arrivo: e' l'unica domanda che
-- questa tabella si sente fare spesso adesso.
create index if not exists applications_da_leggere
  on applications (created_at desc)
  where archived = false and status = 'pending';

-- ── Verifica ──
-- Dopo questa migrazione: `archivio` deve valere 38 e `da_leggere` 0.
select
  count(*) filter (where archived)                                as archivio,
  count(*) filter (where not archived)                            as nuove,
  count(*) filter (where not archived and status = 'pending')     as da_leggere
from applications;
