-- Stream profile updates over Realtime, so a theme saved on one device applies
-- on the user's other open devices without a refresh (see ThemeDefault).
-- Realtime applies RLS to postgres_changes, so profiles_select_own still
-- limits each subscriber to their own row.
alter publication supabase_realtime add table public.profiles;
