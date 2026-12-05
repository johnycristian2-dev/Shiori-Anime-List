-- ═══════════════ v0.33 · Clubes (comunidades criadas pela galera) ═══════════════
-- Cada clube tem mural, chat próprio (sala "club:<id>") e membros com papéis (dono, moderador, membro).
-- Clube aberto: entra quem quiser. Clube com aprovação: dono/moderador aceita.
-- Menores de 18 podem entrar e ler, mas não escrevem (mesma regra dos chats públicos).

create table if not exists public.clubs (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  name         text not null check (char_length(trim(name)) between 3 and 50),
  description  text not null default '' check (char_length(description) <= 500),
  emoji        text not null default '栞' check (char_length(emoji) between 1 and 4),
  color        text not null default '#cbb2ff' check (color ~ '^#[0-9a-fA-F]{6}$'),
  media        jsonb check (media is null or octet_length(media::text) < 2000),   -- anime de capa (opcional)
  privacy      text not null default 'open' check (privacy in ('open', 'approval')),
  owner        uuid references auth.users (id) on delete set null,
  member_count int not null default 0,
  post_count   int not null default 0,
  last_activity_at timestamptz not null default now(),
  hidden       boolean not null default false,     -- escondido pela moderação
  created_at   timestamptz not null default now()
);
create index if not exists clubs_active_idx on public.clubs (hidden, last_activity_at desc);
alter table public.clubs enable row level security;
drop policy if exists "ver clubes" on public.clubs;
create policy "ver clubes" on public.clubs for select using (not hidden or public.is_admin() or owner = auth.uid());

create table if not exists public.club_members (
  club_id   uuid not null references public.clubs (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade,
  role      text not null default 'member' check (role in ('owner', 'mod', 'member')),
  status    text not null default 'member' check (status in ('member', 'pending', 'banned')),
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
create index if not exists club_members_user_idx on public.club_members (user_id, status);
alter table public.club_members enable row level security;

create or replace function public.club_role(p_club uuid)
returns text language sql stable security definer set search_path = public as $$
  select case when status = 'member' then role else status end from public.club_members where club_id = p_club and user_id = auth.uid();
$$;
revoke all on function public.club_role(uuid) from public, anon;
grant execute on function public.club_role(uuid) to authenticated;

create or replace function public.club_is_staff(p_club uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.club_role(p_club) in ('owner', 'mod'), false) or public.is_admin();
$$;
revoke all on function public.club_is_staff(uuid) from public, anon;
grant execute on function public.club_is_staff(uuid) to authenticated;

create or replace function public.club_is_member(p_club uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.club_role(p_club) in ('owner', 'mod', 'member'), false);
$$;
revoke all on function public.club_is_member(uuid) from public, anon;
grant execute on function public.club_is_member(uuid) to authenticated;

drop policy if exists "ver membros do clube" on public.club_members;
create policy "ver membros do clube" on public.club_members for select using (
  (status = 'member' and public.can_see_user(user_id)) or user_id = auth.uid() or public.club_is_staff(club_id)
);

-- ─── mural ───
create table if not exists public.club_posts (
  id         bigint generated always as identity primary key,
  club_id    uuid not null references public.clubs (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body       text not null check (char_length(trim(body)) between 1 and 2000),
  media      jsonb check (media is null or octet_length(media::text) < 2000),
  spoiler    boolean not null default false,
  pinned     boolean not null default false,
  hidden     boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists club_posts_idx on public.club_posts (club_id, pinned desc, created_at desc);
alter table public.club_posts enable row level security;
drop policy if exists "ver mural" on public.club_posts;
create policy "ver mural" on public.club_posts for select using (
  exists (select 1 from public.clubs c where c.id = club_id and (not c.hidden or public.is_admin()))
  and (not hidden or user_id = auth.uid() or public.club_is_staff(club_id))
  and public.can_see_user(user_id)
);
drop policy if exists "postar no mural" on public.club_posts;
create policy "postar no mural" on public.club_posts for insert to authenticated with check (
  user_id = auth.uid() and public.club_is_member(club_id) and not public.i_am_minor()
);
drop policy if exists "apagar post do mural" on public.club_posts;
create policy "apagar post do mural" on public.club_posts for delete to authenticated using (user_id = auth.uid() or public.club_is_staff(club_id));

create or replace function public.club_post_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.community_paused() then raise exception 'community_paused' using errcode = 'P0001'; end if;
  if public.is_muted(new.user_id) then raise exception 'muted' using errcode = 'P0001'; end if;
  if public.has_hate_terms(new.body) then raise exception 'hate_terms' using errcode = 'P0001'; end if;
  if (select count(*) from public.club_posts where user_id = new.user_id and created_at > now() - interval '10 minutes') >= 10 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  new.pinned := false; new.hidden := false; new.created_at := now();
  return new;
end $$;
revoke execute on function public.club_post_before() from public, anon, authenticated;
drop trigger if exists club_post_before on public.club_posts;
create trigger club_post_before before insert on public.club_posts for each row execute function public.club_post_before();

create or replace function public.club_post_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.clubs set post_count = post_count + 1, last_activity_at = now() where id = new.club_id;
    if position('@' in new.body) > 0 then
      perform public.notify_mentions(new.user_id, new.body, '/clubes/' || (select slug from public.clubs where id = new.club_id));
    end if;
  else
    update public.clubs set post_count = greatest(post_count - 1, 0) where id = old.club_id;
  end if;
  return null;
end $$;
revoke execute on function public.club_post_after() from public, anon, authenticated;
drop trigger if exists club_post_after on public.club_posts;
create trigger club_post_after after insert or delete on public.club_posts for each row execute function public.club_post_after();

-- ─── chat do clube: sala "club:<uuid>" (só membros leem e escrevem) ───
alter table public.chat_rooms drop constraint if exists chat_rooms_id_check;
alter table public.chat_rooms add constraint chat_rooms_id_check
  check (id ~ '^(media:[0-9]{1,9}|season:(WINTER|SPRING|SUMMER|FALL)-[0-9]{4}|geral|club:[0-9a-f-]{36})$');

create or replace function public.room_open_to_me(rid text)
returns boolean language sql stable security definer set search_path = public as $$
  select rid not like 'club:%' or public.club_is_member(substr(rid, 6)::uuid) or public.is_admin();
$$;
revoke all on function public.room_open_to_me(text) from public;
grant execute on function public.room_open_to_me(text) to anon, authenticated;

drop policy if exists "ver salas" on public.chat_rooms;
create policy "ver salas" on public.chat_rooms for select using (public.room_open_to_me(id));
drop policy if exists "ler mensagens" on public.chat_messages;
create policy "ler mensagens" on public.chat_messages for select using (
  (not hidden or user_id = auth.uid() or public.is_admin()) and public.can_see_user(user_id) and public.room_open_to_me(room_id)
);
drop policy if exists "escrever mensagem" on public.chat_messages;
create policy "escrever mensagem" on public.chat_messages for insert to authenticated with check (
  user_id = auth.uid()
  and not public.i_am_minor()
  and not exists (select 1 from public.chat_mutes m where m.user_id = auth.uid() and m.until > now())
  and public.room_open_to_me(room_id)
);
-- dono/moderador do clube apaga mensagem do chat do clube
drop policy if exists "apagar mensagem" on public.chat_messages;
create policy "apagar mensagem" on public.chat_messages for delete to authenticated using (
  user_id = auth.uid() or public.is_admin() or (room_id like 'club:%' and public.club_is_staff(substr(room_id, 6)::uuid))
);

-- ensure_room não cria sala de clube (ela nasce junto com o clube)
create or replace function public.ensure_room(rid text, rtitle text, rmedia jsonb default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if rid like 'club:%' then return; end if;
  if rmedia is not null and octet_length(rmedia::text) > 2000 then raise exception 'media too large'; end if;
  insert into public.chat_rooms (id, title, media) values (rid, left(rtitle, 200), rmedia) on conflict (id) do nothing;
end;
$$;

-- ─── ações ───
create or replace function public.club_create(p_name text, p_slug text, p_description text, p_emoji text, p_color text, p_privacy text, p_media jsonb default null)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); cid uuid; s text;
begin
  if me is null then raise exception 'not signed in'; end if;
  if public.i_am_minor() then raise exception 'minor' using errcode = 'P0001'; end if;
  if public.community_paused() then raise exception 'community_paused' using errcode = 'P0001'; end if;
  if public.has_hate_terms(p_name || ' ' || coalesce(p_description, '') || ' ' || p_slug) then raise exception 'hate_terms' using errcode = 'P0001'; end if;
  if (select count(*) from public.clubs where owner = me) >= 5 then raise exception 'club_limit' using errcode = 'P0001'; end if;
  -- conta precisa ter pelo menos 1 dia (contra conta criada só pra spam)
  if (select created_at from auth.users where id = me) > now() - interval '1 day' and not public.is_admin() then
    raise exception 'new_account' using errcode = 'P0001';
  end if;
  s := lower(regexp_replace(trim(p_slug), '[^a-zA-Z0-9-]+', '-', 'g'));
  s := trim(both '-' from s);
  if s !~ '^[a-z0-9-]{3,40}$' then raise exception 'bad_slug' using errcode = 'P0001'; end if;
  if exists (select 1 from public.clubs where slug = s) then raise exception 'slug_taken' using errcode = 'P0001'; end if;
  insert into public.clubs (slug, name, description, emoji, color, privacy, media, owner, member_count)
  values (s, trim(p_name), coalesce(trim(p_description), ''), coalesce(nullif(trim(p_emoji), ''), '栞'), coalesce(p_color, '#cbb2ff'),
          coalesce(p_privacy, 'open'), p_media, me, 1)
  returning id into cid;
  insert into public.club_members (club_id, user_id, role) values (cid, me, 'owner');
  insert into public.chat_rooms (id, title) values ('club:' || cid, left(trim(p_name), 200)) on conflict do nothing;
  return s;
end $$;
revoke all on function public.club_create(text, text, text, text, text, text, jsonb) from public, anon;
grant execute on function public.club_create(text, text, text, text, text, text, jsonb) to authenticated;

create or replace function public.club_update(p_club uuid, p_name text, p_description text, p_emoji text, p_color text, p_privacy text, p_media jsonb default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.club_role(p_club) = 'owner' or public.is_admin()) then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  if public.has_hate_terms(p_name || ' ' || coalesce(p_description, '')) then raise exception 'hate_terms' using errcode = 'P0001'; end if;
  update public.clubs set name = trim(p_name), description = coalesce(trim(p_description), ''), emoji = coalesce(nullif(trim(p_emoji), ''), emoji),
    color = coalesce(p_color, color), privacy = coalesce(p_privacy, privacy), media = p_media
  where id = p_club;
  update public.chat_rooms set title = left(trim(p_name), 200) where id = 'club:' || p_club;
end $$;
revoke all on function public.club_update(uuid, text, text, text, text, text, jsonb) from public, anon;
grant execute on function public.club_update(uuid, text, text, text, text, text, jsonb) to authenticated;

create or replace function public.club_join(p_club uuid)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c record; st text; cur text;
begin
  if me is null then raise exception 'not signed in'; end if;
  select * into c from public.clubs where id = p_club and not hidden;
  if c is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  select status into cur from public.club_members where club_id = p_club and user_id = me;
  if cur = 'banned' then raise exception 'banned' using errcode = 'P0001'; end if;
  if cur in ('member', 'pending') then return cur; end if;
  if (select count(*) from public.club_members where user_id = me and status = 'member') >= 50 then raise exception 'club_limit' using errcode = 'P0001'; end if;
  st := case when c.privacy = 'open' then 'member' else 'pending' end;
  insert into public.club_members (club_id, user_id, status) values (p_club, me, st);
  if st = 'member' then
    update public.clubs set member_count = member_count + 1, last_activity_at = now() where id = p_club;
  end if;
  if c.owner is not null and c.owner <> me then
    insert into public.notifications (user_id, actor, kind, link)
    select c.owner, me, 'club_join', '/clubes/' || c.slug
    where not exists (select 1 from public.notifications where user_id = c.owner and actor = me and kind = 'club_join' and created_at > now() - interval '1 day');
  end if;
  return st;
end $$;
revoke all on function public.club_join(uuid) from public, anon;
grant execute on function public.club_join(uuid) to authenticated;

create or replace function public.club_leave(p_club uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r text; heir uuid;
begin
  select role into r from public.club_members where club_id = p_club and user_id = me and status = 'member';
  delete from public.club_members where club_id = p_club and user_id = me and status <> 'banned';
  if r is null then return; end if;
  update public.clubs set member_count = greatest(member_count - 1, 0) where id = p_club;
  if r = 'owner' then
    -- passa o clube pro moderador mais antigo, senão pro membro mais antigo
    select user_id into heir from public.club_members where club_id = p_club and status = 'member'
      order by (role = 'mod') desc, joined_at limit 1;
    if heir is null then
      delete from public.chat_rooms where id = 'club:' || p_club;
      delete from public.clubs where id = p_club;
    else
      update public.club_members set role = 'owner' where club_id = p_club and user_id = heir;
      update public.clubs set owner = heir where id = p_club;
    end if;
  end if;
end $$;
revoke all on function public.club_leave(uuid) from public, anon;
grant execute on function public.club_leave(uuid) to authenticated;

-- dono/moderador: aceitar, recusar, banir, desbanir, promover
create or replace function public.club_moderate(p_club uuid, p_user uuid, p_action text)
returns void language plpgsql security definer set search_path = public as $$
declare my text := public.club_role(p_club); their record; c record;
begin
  if not public.club_is_staff(p_club) then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  select * into their from public.club_members where club_id = p_club and user_id = p_user;
  select * into c from public.clubs where id = p_club;
  if p_user = auth.uid() then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  -- moderador não mexe em dono nem em outro moderador
  if their.role in ('owner', 'mod') and my <> 'owner' and not public.is_admin() then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  if p_action = 'accept' and their.status = 'pending' then
    update public.club_members set status = 'member', joined_at = now() where club_id = p_club and user_id = p_user;
    update public.clubs set member_count = member_count + 1 where id = p_club;
  elsif p_action = 'reject' and their.status = 'pending' then
    delete from public.club_members where club_id = p_club and user_id = p_user;
  elsif p_action = 'kick' and their.status = 'member' then
    delete from public.club_members where club_id = p_club and user_id = p_user;
    update public.clubs set member_count = greatest(member_count - 1, 0) where id = p_club;
  elsif p_action = 'ban' then
    if their.status = 'member' then update public.clubs set member_count = greatest(member_count - 1, 0) where id = p_club; end if;
    insert into public.club_members (club_id, user_id, role, status) values (p_club, p_user, 'member', 'banned')
      on conflict (club_id, user_id) do update set status = 'banned', role = 'member';
    delete from public.club_posts where club_id = p_club and user_id = p_user and created_at > now() - interval '1 day';
  elsif p_action = 'unban' and their.status = 'banned' then
    delete from public.club_members where club_id = p_club and user_id = p_user;
  elsif p_action in ('promote', 'demote') and their.status = 'member' and (my = 'owner' or public.is_admin()) then
    update public.club_members set role = case when p_action = 'promote' then 'mod' else 'member' end
     where club_id = p_club and user_id = p_user and role <> 'owner';
  elsif p_action = 'transfer' and their.status = 'member' and (my = 'owner' or public.is_admin()) then
    update public.club_members set role = 'mod' where club_id = p_club and role = 'owner';
    update public.club_members set role = 'owner' where club_id = p_club and user_id = p_user;
    update public.clubs set owner = p_user where id = p_club;
  else
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
end $$;
revoke all on function public.club_moderate(uuid, uuid, text) from public, anon;
grant execute on function public.club_moderate(uuid, uuid, text) to authenticated;

create or replace function public.club_pin(p_post bigint, p_pinned boolean)
returns void language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  select club_id into cid from public.club_posts where id = p_post;
  if cid is null or not public.club_is_staff(cid) then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  update public.club_posts set pinned = p_pinned where id = p_post;
end $$;
revoke all on function public.club_pin(bigint, boolean) from public, anon;
grant execute on function public.club_pin(bigint, boolean) to authenticated;

-- convidar amigos (só quem é membro; vira notificação)
create or replace function public.club_invite(p_club uuid, p_users uuid[])
returns int language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c record; u uuid; n int := 0;
begin
  if not public.club_is_member(p_club) then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  select * into c from public.clubs where id = p_club;
  foreach u in array p_users[1:20] loop
    continue when not public.are_friends(me, u);
    continue when exists (select 1 from public.club_members where club_id = p_club and user_id = u);
    continue when exists (select 1 from public.notifications where user_id = u and actor = me and kind = 'club_invite' and link = '/clubes/' || c.slug);
    insert into public.notifications (user_id, actor, kind, link, preview) values (u, me, 'club_invite', '/clubes/' || c.slug, left(c.name, 160));
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.club_invite(uuid, uuid[]) from public, anon;
grant execute on function public.club_invite(uuid, uuid[]) to authenticated;

-- denúncia de clube: vai pra moderação do site com o nome e a descrição
create or replace function public.club_report(p_club uuid, p_reason text, p_details text default null)
returns void language plpgsql security definer set search_path = public as $$
declare c record;
begin
  select * into c from public.clubs where id = p_club;
  if c is null or auth.uid() is null then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  insert into public.reports (reporter, target_user, target_kind, target_id, reason, details)
  values (auth.uid(), coalesce(c.owner, auth.uid()), 'club', c.slug, p_reason,
          left('Clube "' || c.name || '": ' || c.description || coalesce(' — ' || nullif(trim(p_details), ''), ''), 500));
end $$;
revoke all on function public.club_report(uuid, text, text) from public, anon;
grant execute on function public.club_report(uuid, text, text) to authenticated;

-- moderação do site: esconder/mostrar clube
create or replace function public.admin_club_hide(p_club uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  update public.clubs set hidden = p_hidden where id = p_club;
  insert into public.mod_log (actor, action, target_user, details)
  select auth.uid(), case when p_hidden then 'club_hide' else 'club_show' end, owner, jsonb_build_object('club', slug, 'name', name) from public.clubs where id = p_club;
end $$;
revoke all on function public.admin_club_hide(uuid, boolean) from public, anon;
grant execute on function public.admin_club_hide(uuid, boolean) to authenticated;

-- lista de clubes (busca, populares, meus)
create or replace function public.club_list(p_q text default null, p_mine boolean default false, p_limit int default 40)
returns table (id uuid, slug text, name text, description text, emoji text, color text, media jsonb, privacy text,
               member_count int, post_count int, last_activity_at timestamptz, my_role text)
language sql stable security definer set search_path = public as $$
  select c.id, c.slug, c.name, c.description, c.emoji, c.color, c.media, c.privacy, c.member_count, c.post_count, c.last_activity_at,
         (select case when m.status = 'member' then m.role else m.status end from public.club_members m where m.club_id = c.id and m.user_id = auth.uid())
    from public.clubs c
   where not c.hidden
     and (not p_mine or exists (select 1 from public.club_members m where m.club_id = c.id and m.user_id = auth.uid() and m.status in ('member', 'pending')))
     and (p_q is null or trim(p_q) = '' or c.name ilike '%' || trim(p_q) || '%' or c.description ilike '%' || trim(p_q) || '%')
   order by (c.member_count * 2 + c.post_count) * exp(-extract(epoch from now() - c.last_activity_at) / 1209600.0) desc, c.created_at desc
   limit least(coalesce(p_limit, 40), 100);
$$;
grant execute on function public.club_list(text, boolean, int) to anon, authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'club_posts') then
    alter publication supabase_realtime add table public.club_posts;
  end if;
end $$;
