-- ═══════════════ v0.32 · Chat mais vivo: reações e @menções ═══════════════

-- ─── reações com emoji (salas públicas e DMs) ───
create table if not exists public.chat_reactions (
  message_id bigint not null references public.chat_messages (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  emoji      text not null check (emoji in ('❤️', '😂', '😮', '😢', '🔥', '👍', '👀', '💀')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);
create index if not exists chat_reactions_msg_idx on public.chat_reactions (message_id);
alter table public.chat_reactions enable row level security;
drop policy if exists "ver reações" on public.chat_reactions;
create policy "ver reações" on public.chat_reactions for select using (true);
create or replace function public.i_can_react()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and not public.is_muted(auth.uid()) and not public.community_paused();
$$;
revoke all on function public.i_can_react() from public, anon;
grant execute on function public.i_can_react() to authenticated;
drop policy if exists "reagir" on public.chat_reactions;
create policy "reagir" on public.chat_reactions for insert to authenticated with check (user_id = auth.uid() and public.i_can_react());
drop policy if exists "tirar reação" on public.chat_reactions;
create policy "tirar reação" on public.chat_reactions for delete to authenticated using (user_id = auth.uid());

create table if not exists public.dm_reactions (
  message_id bigint not null references public.dm_messages (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  emoji      text not null check (emoji in ('❤️', '😂', '😮', '😢', '🔥', '👍', '👀', '💀')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);
create index if not exists dm_reactions_msg_idx on public.dm_reactions (message_id);
alter table public.dm_reactions enable row level security;
create or replace function public.dm_message_visible(mid bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.dm_messages m where m.id = mid and public.dm_is_member(m.thread_id));
$$;
revoke all on function public.dm_message_visible(bigint) from public, anon;
grant execute on function public.dm_message_visible(bigint) to authenticated;
drop policy if exists "ver reações da conversa" on public.dm_reactions;
create policy "ver reações da conversa" on public.dm_reactions for select to authenticated using (public.dm_message_visible(message_id));
drop policy if exists "reagir na conversa" on public.dm_reactions;
create policy "reagir na conversa" on public.dm_reactions for insert to authenticated with check (user_id = auth.uid() and public.dm_message_visible(message_id));
drop policy if exists "tirar reação da conversa" on public.dm_reactions;
create policy "tirar reação da conversa" on public.dm_reactions for delete to authenticated using (user_id = auth.uid());

-- limite: 40 reações por minuto por pessoa (contra robô)
create or replace function public.reaction_rate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.chat_reactions where user_id = new.user_id and created_at > now() - interval '1 minute')
   + (select count(*) from public.dm_reactions where user_id = new.user_id and created_at > now() - interval '1 minute') >= 40 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  new.created_at := now();
  return new;
end $$;
revoke execute on function public.reaction_rate() from public, anon, authenticated;
drop trigger if exists chat_reactions_rate on public.chat_reactions;
create trigger chat_reactions_rate before insert on public.chat_reactions for each row execute function public.reaction_rate();
drop trigger if exists dm_reactions_rate on public.dm_reactions;
create trigger dm_reactions_rate before insert on public.dm_reactions for each row execute function public.reaction_rate();

-- tempo real (com o antigo e o novo registro, pra saber o que saiu)
alter table public.chat_reactions replica identity full;
alter table public.dm_reactions replica identity full;
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'chat_reactions') then
    alter publication supabase_realtime add table public.chat_reactions;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'dm_reactions') then
    alter publication supabase_realtime add table public.dm_reactions;
  end if;
end $$;

-- ─── @menções nas salas: viram notificação ───
alter table public.notifications add column if not exists link text check (link is null or link ~ '^/[A-Za-z0-9/_:%.\-]{0,200}$');
alter table public.notifications add column if not exists preview text check (preview is null or char_length(preview) <= 160);
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('follow', 'request', 'accepted', 'like', 'comment', 'mention', 'club_invite', 'club_join'));

create or replace function public.notify_mentions(p_actor uuid, p_body text, p_link text)
returns void language plpgsql security definer set search_path = public as $$
declare uname text; target uuid; n int := 0;
begin
  for uname in select distinct lower(m[1]) from regexp_matches(p_body, '@([A-Za-z0-9_]{3,20})', 'g') as m loop
    exit when n >= 5;
    select user_id into target from public.profiles where lower(username) = uname;
    continue when target is null or target = p_actor;
    -- não avisa quem bloqueou/foi bloqueado nem menor de idade (contato de estranho)
    continue when exists (select 1 from public.blocks where (blocker = target and blocked = p_actor) or (blocker = p_actor and blocked = target));
    continue when public.is_minor(target);
    -- no máximo 1 aviso de menção da mesma pessoa por minuto
    continue when exists (select 1 from public.notifications where user_id = target and actor = p_actor and kind = 'mention' and created_at > now() - interval '1 minute');
    insert into public.notifications (user_id, actor, kind, link, preview) values (target, p_actor, 'mention', p_link, left(p_body, 160));
    n := n + 1;
  end loop;
exception when others then null;
end $$;
revoke all on function public.notify_mentions(uuid, text, text) from public, anon, authenticated;

create or replace function public.chat_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.chat_rooms set message_count = message_count + 1, last_message_at = new.created_at where id = new.room_id;
  if position('@' in new.body) > 0 then
    perform public.notify_mentions(new.user_id, new.body, '/chat/' || replace(new.room_id, ':', '%3A'));
  end if;
  return new;
end $$;
