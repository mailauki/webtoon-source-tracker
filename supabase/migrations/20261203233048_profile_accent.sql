-- The accent colour a user picked in Settings. Null means they never picked
-- one, so the app's default (blue) applies. Written by the user under
-- profiles_update_own, and sent to their other devices by the Realtime
-- publication profiles is already in.
alter table public.profiles
  add column accent text check (accent in ('blue', 'purple', 'pink', 'red', 'orange', 'yellow', 'green'));
