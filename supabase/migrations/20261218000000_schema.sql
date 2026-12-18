-- TeleScope schema: catalogue, discoveries, collections, with row level security.
-- Additive only: later changes go in new migration files.

create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------------------
-- profiles: one per auth user; display_name is shown as curator (R1, R10).
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now()
);

-- A profile is created with every user, from user_metadata.display_name
-- (falling back to the part of the email before the @).
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      split_part(new.email, '@', 1),
      'Member'
    ), 80)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- films: the 100-film catalogue (data/catalogue/films.json) with embeddings.
-- ---------------------------------------------------------------------------
create table public.films (
  id text primary key,                 -- Wikidata id, e.g. Q200437
  title text not null,
  year integer,
  directors text[] not null default '{}',
  countries text[] not null default '{}',
  languages text[] not null default '{}',
  genres text[] not null default '{}',
  text_kind text,                      -- 'plot' or 'summary'
  text_section text,
  text_content text not null default '',
  text_source_url text,
  text_license text,
  summary text,
  wikipedia_url text,
  wikidata_url text,
  imdb_id text,
  imdb_url text,
  imdb_votes integer,
  imdb_rating numeric(3, 1),
  image jsonb,                         -- {file, url, page} from Wikimedia Commons, or null
  embedding extensions.vector(1024),
  embedded_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Discoveries: conversations, their messages and the films picked (R3–R6).
-- ---------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index conversations_user_updated_idx on public.conversations (user_id, updated_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null default '',
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

create table public.picks (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  message_id uuid references public.messages (id) on delete cascade, -- the request this pick answers
  film_id text not null references public.films (id),
  explanation text not null default '',
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index picks_conversation_idx on public.picks (conversation_id, created_at, position);

-- A new message moves its conversation to the top of the list (R6).
create function public.touch_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations set updated_at = now() where id = new.conversation_id;
  return new;
end;
$$;

create trigger messages_touch_conversation
  after insert on public.messages
  for each row execute function public.touch_conversation();

-- ---------------------------------------------------------------------------
-- Collections (R7–R10). user_id references profiles so the curator's
-- display name can be embedded: collections(*, profiles(display_name)).
-- ---------------------------------------------------------------------------
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  introduction text not null default '',
  is_public boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index collections_user_idx on public.collections (user_id, updated_at desc);
create index collections_published_idx on public.collections (published_at desc) where is_public;

-- published_at follows is_public: set when published, cleared when unpublished,
-- so Explore can order by published_at desc (R9, R10).
create function public.collections_set_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_public and (tg_op = 'INSERT' or not old.is_public) then
    new.published_at := coalesce(case when tg_op = 'INSERT' then new.published_at end, now());
  elsif not new.is_public then
    new.published_at := null;
  end if;
  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create trigger collections_published_at
  before insert or update on public.collections
  for each row execute function public.collections_set_published_at();

create table public.collection_films (
  collection_id uuid not null references public.collections (id) on delete cascade,
  film_id text not null references public.films (id),
  note text not null default '',
  position integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (collection_id, film_id)
);
create index collection_films_position_idx on public.collection_films (collection_id, position);

-- ---------------------------------------------------------------------------
-- Row level security. Every page needs sign-in (R2): nothing is granted to anon.
-- The service role (server scripts, admin client) bypasses RLS.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.films enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.picks enable row level security;
alter table public.collections enable row level security;
alter table public.collection_films enable row level security;

-- profiles: readable by members; each member edits only their own.
create policy "profiles readable by members" on public.profiles
  for select to authenticated using (true);
create policy "profiles insert own" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles update own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- films: read-only catalogue for members.
create policy "films readable by members" on public.films
  for select to authenticated using (true);

-- conversations, messages, picks: owner only.
create policy "conversations owner all" on public.conversations
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "messages owner all" on public.messages
  for all to authenticated
  using (exists (select 1 from public.conversations c
                 where c.id = conversation_id and c.user_id = (select auth.uid())))
  with check (exists (select 1 from public.conversations c
                      where c.id = conversation_id and c.user_id = (select auth.uid())));

create policy "picks owner all" on public.picks
  for all to authenticated
  using (exists (select 1 from public.conversations c
                 where c.id = conversation_id and c.user_id = (select auth.uid())))
  with check (exists (select 1 from public.conversations c
                      where c.id = conversation_id and c.user_id = (select auth.uid())));

-- collections: readable by the owner or when public; writable by the owner only.
create policy "collections readable by owner or when public" on public.collections
  for select to authenticated using (is_public or user_id = (select auth.uid()));
create policy "collections insert own" on public.collections
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "collections update own" on public.collections
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "collections delete own" on public.collections
  for delete to authenticated using (user_id = (select auth.uid()));

-- collection_films: follow their collection.
create policy "collection films readable with collection" on public.collection_films
  for select to authenticated
  using (exists (select 1 from public.collections c
                 where c.id = collection_id and (c.is_public or c.user_id = (select auth.uid()))));
create policy "collection films insert by owner" on public.collection_films
  for insert to authenticated
  with check (exists (select 1 from public.collections c
                      where c.id = collection_id and c.user_id = (select auth.uid())));
create policy "collection films update by owner" on public.collection_films
  for update to authenticated
  using (exists (select 1 from public.collections c
                 where c.id = collection_id and c.user_id = (select auth.uid())))
  with check (exists (select 1 from public.collections c
                      where c.id = collection_id and c.user_id = (select auth.uid())));
create policy "collection films delete by owner" on public.collection_films
  for delete to authenticated
  using (exists (select 1 from public.collections c
                 where c.id = collection_id and c.user_id = (select auth.uid())));

-- Belt and braces: anon gets no table privileges at all.
revoke all on public.profiles, public.films, public.conversations, public.messages,
  public.picks, public.collections, public.collection_films from anon;

-- ---------------------------------------------------------------------------
-- match_films: cosine-nearest films to a query embedding, excluding ids
-- already shown (R3, R5). Runs as the caller, so RLS applies.
-- ---------------------------------------------------------------------------
create function public.match_films(
  query_embedding extensions.vector(1024),
  match_count integer default 16,
  exclude_ids text[] default '{}'
)
returns table (
  id text,
  title text,
  year integer,
  directors text[],
  countries text[],
  languages text[],
  genres text[],
  text_kind text,
  text_content text,
  summary text,
  imdb_votes integer,
  imdb_rating numeric,
  image jsonb,
  similarity double precision
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select f.id, f.title, f.year, f.directors, f.countries, f.languages, f.genres,
         f.text_kind, f.text_content, f.summary, f.imdb_votes, f.imdb_rating, f.image,
         1 - (f.embedding <=> query_embedding) as similarity
  from public.films f
  where f.embedding is not null
    and not (f.id = any (coalesce(exclude_ids, '{}')))
  order by f.embedding <=> query_embedding
  limit greatest(1, least(coalesce(match_count, 16), 100));
$$;

revoke execute on function public.match_films(extensions.vector, integer, text[]) from public, anon;
grant execute on function public.match_films(extensions.vector, integer, text[]) to authenticated, service_role;
