-- Which labels and buttons a user has switched off on title cards, from the
-- "Card labels and buttons" section in Settings.
--
-- A list of what is hidden rather than one boolean per part: empty means the
-- full card, and a part added later shows for everyone without a migration.
-- The names are CARD_PARTS in lib/data/card-parts.ts; readers ignore any they
-- do not know.
alter table public.library_prefs
  add column hidden_card_parts text[] not null default '{}';

comment on column public.library_prefs.hidden_card_parts is
  'Card labels and buttons the user has hidden. Empty shows everything.';
