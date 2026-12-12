-- The Weekly Makeover: scheduled publishing, the weekly email, and joining the list at sign-up.

-- The day a draft goes live (US Eastern). Cleared once it is published.
alter table public.recipes
  add column publish_on date,
  add constraint recipes_publish_on_draft_only check (publish_on is null or status = 'draft');

create index recipes_publish_on_idx on public.recipes (publish_on) where publish_on is not null;

-- One row per week, even a week with nothing new, so a week is never sent twice
create table public.newsletter_issues (
  id uuid primary key default gen_random_uuid(),
  -- The Monday the issue belongs to
  issue_date date not null unique,
  -- Held by the run that is sending, so two runs never send at once
  locked_until timestamptz,
  -- Null until every subscriber has been sent it. The next run finishes an open issue.
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Recipes the list already knows about. A published recipe with no row goes in the next issue.
create table public.newsletter_recipes (
  recipe_id uuid primary key references public.recipes (id) on delete cascade,
  -- Null for recipes that were live before the first issue
  issue_id uuid references public.newsletter_issues (id) on delete cascade
);

create index newsletter_recipes_issue_idx on public.newsletter_recipes (issue_id);

insert into public.newsletter_recipes (recipe_id)
select id from public.recipes where status = 'published';

-- Who has been sent each issue, so a run that stops halfway picks up where it left off
create table public.newsletter_deliveries (
  issue_id uuid not null references public.newsletter_issues (id) on delete cascade,
  subscriber_id uuid not null references public.email_subscribers (id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (issue_id, subscriber_id)
);

create index newsletter_deliveries_subscriber_idx
  on public.newsletter_deliveries (subscriber_id);

-- No policies on purpose: only the server reads or writes these
alter table public.newsletter_issues enable row level security;
alter table public.newsletter_recipes enable row level security;
alter table public.newsletter_deliveries enable row level security;
revoke all on public.newsletter_issues from anon, authenticated;
revoke all on public.newsletter_recipes from anon, authenticated;
revoke all on public.newsletter_deliveries from anon, authenticated;

-- The sign-up form's Weekly Makeover box arrives as user metadata. Confirming the account proves
-- the address, so it joins the list confirmed. This is a trigger and not app code because a
-- confirmation link opened on another device never reaches a signed-in callback. Someone who
-- unsubscribed stays off: the box starts checked, so it is not a request to come back.
create function public.handle_weekly_makeover_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.email_subscribers (
    email, status, token, confirmed_at, user_id,
    signup_path, signup_source, signup_medium, signup_campaign
  )
  values (
    lower(new.email),
    'confirmed',
    replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
    now(),
    (select id from public.users where auth_id = new.id),
    '/login',
    left(new.raw_user_meta_data ->> 'signup_source', 255),
    left(new.raw_user_meta_data ->> 'signup_medium', 255),
    left(new.raw_user_meta_data ->> 'signup_campaign', 255)
  )
  on conflict (email) do update
    set status = 'confirmed',
        confirmed_at = excluded.confirmed_at,
        user_id = coalesce(public.email_subscribers.user_id, excluded.user_id)
    where public.email_subscribers.status = 'pending';
  return new;
exception when others then
  -- The list must never block an account
  raise warning 'Could not add a new account to the email list: %', sqlerrm;
  return new;
end;
$$;

revoke execute on function public.handle_weekly_makeover_signup() from public, anon, authenticated;

create trigger on_auth_user_email_confirmed
  after update of email_confirmed_at on auth.users
  for each row
  when (
    old.email_confirmed_at is null
    and new.email_confirmed_at is not null
    and new.raw_user_meta_data ->> 'weekly_makeover' = 'true'
  )
  execute function public.handle_weekly_makeover_signup();

-- Projects without email confirmation create the account already confirmed. Triggers run in name
-- order, so on_auth_user_created has made the profile row by now.
create trigger on_auth_user_created_confirmed
  after insert on auth.users
  for each row
  when (
    new.email_confirmed_at is not null
    and new.raw_user_meta_data ->> 'weekly_makeover' = 'true'
  )
  execute function public.handle_weekly_makeover_signup();
