-- ─────────────────────────────────────────────────────────────────────
-- Il numero di telefono di chi sta nel team.
--
-- Serve per mandare su WhatsApp la task appena assegnata. Oggi la
-- notifica va solo via mail, e una mail la si legge quando la si
-- apre: una serata invece si organizza nel pomeriggio.
--
-- Vuoto non e' un errore: chi non lascia il numero continua a
-- ricevere soltanto la mail, esattamente come adesso. Niente di
-- quello che funziona oggi dipende da questa colonna.
-- ─────────────────────────────────────────────────────────────────────

alter table team_members add column if not exists phone text;

-- ── Verifica ──
select
  count(*)                as persone,
  count(phone)            as con_numero,
  count(*) - count(phone) as senza_numero
from team_members
where active;
