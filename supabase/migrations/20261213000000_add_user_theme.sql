-- The site theme a member picked, so The Weekly Makeover can match it. Null until they pick
-- one, which emails treat as the site's default (dark).
alter table public.users
  add column theme text check (theme in ('dark', 'light'));

-- The site saves the choice in the auth user's metadata, where the browser can read it with the
-- session. This copies it to the profile row for the email job.
create or replace function public.sync_user_theme()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.users
  set theme = case
    when new.raw_user_meta_data ->> 'theme' in ('dark', 'light')
      then new.raw_user_meta_data ->> 'theme'
  end
  where auth_id = new.id;
  return new;
end;
$$;

revoke execute on function public.sync_user_theme() from public, anon, authenticated;

create trigger on_auth_user_theme_changed
  after update of raw_user_meta_data on auth.users
  for each row
  when (old.raw_user_meta_data ->> 'theme' is distinct from new.raw_user_meta_data ->> 'theme')
  execute function public.sync_user_theme();
