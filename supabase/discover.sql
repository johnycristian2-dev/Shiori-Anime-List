-- ═══════════════ v0.34 · Descobrir pessoas ═══════════════
-- Sugestões por gosto parecido (animes em comum na lista), amigos de amigos e clubes em comum.
-- Só perfis públicos de adultos aparecem; menor de idade não recebe sugestão de estranho.

create or replace function public.suggest_people(p_limit int default 20)
returns table (user_id uuid, username text, display_name text, avatar_url text,
               common int, mutuals int, clubs int, sample text[], score numeric)
language sql stable security definer set search_path = public as $$
  with me as (
    select auth.uid() as id
  ),
  mine as (
    select (e->>'id')::int as mid, e->>'s' as st, coalesce((e->>'sc')::int, 0) as sc, coalesce(e->>'te', e->>'t') as title
      from public.profiles p, jsonb_array_elements(case when jsonb_typeof(p.snapshot->'entries') = 'array' then p.snapshot->'entries' else '[]'::jsonb end) e
     where p.user_id = (select id from me) and e->>'s' in ('COMPLETED', 'WATCHING', 'REPEATING')
  ),
  following as (
    select followee as id from public.follows where follower = (select id from me) and status in ('accepted', 'pending')
  ),
  friends as (
    select f.followee as id from public.follows f where f.follower = (select id from me) and f.status = 'accepted'
  ),
  cands as (
    select p.user_id, p.username, p.display_name, p.avatar_url, p.snapshot
      from public.profiles p
     where p.user_id <> (select id from me)
       and p.is_public
       and not public.is_minor(p.user_id)
       and not exists (select 1 from following x where x.id = p.user_id)
       and not exists (select 1 from public.blocks b where (b.blocker = (select id from me) and b.blocked = p.user_id) or (b.blocker = p.user_id and b.blocked = (select id from me)))
       and not exists (select 1 from public.chat_mutes m where m.user_id = p.user_id and m.until > now())
     order by p.updated_at desc nulls last
     limit 3000
  ),
  scored as (
    select c.user_id, c.username, c.display_name, c.avatar_url,
           (select count(*) from mine m, jsonb_array_elements(case when jsonb_typeof(c.snapshot->'entries') = 'array' then c.snapshot->'entries' else '[]'::jsonb end) e
             where (e->>'id')::int = m.mid and e->>'s' in ('COMPLETED', 'WATCHING', 'REPEATING'))::int as common,
           (select count(*) from public.follows f where f.followee = c.user_id and f.status = 'accepted' and f.follower in (select id from friends))::int as mutuals,
           (select count(*) from public.club_members a join public.club_members b on a.club_id = b.club_id
             where a.user_id = (select id from me) and a.status = 'member' and b.user_id = c.user_id and b.status = 'member')::int as clubs,
           array(select m.title from mine m, jsonb_array_elements(case when jsonb_typeof(c.snapshot->'entries') = 'array' then c.snapshot->'entries' else '[]'::jsonb end) e
                  where (e->>'id')::int = m.mid and e->>'s' in ('COMPLETED', 'WATCHING', 'REPEATING') and m.title is not null
                  order by m.sc desc, coalesce((e->>'sc')::int, 0) desc limit 3) as sample
      from cands c
  )
  select s.user_id, s.username, s.display_name, s.avatar_url, s.common, s.mutuals, s.clubs, s.sample,
         (s.common + s.mutuals * 4 + s.clubs * 3)::numeric as score
    from scored s
   where (select id from me) is not null
     and not public.is_minor((select id from me))
     and (s.common >= 3 or s.mutuals > 0 or s.clubs > 0)
   order by score desc, s.common desc
   limit least(coalesce(p_limit, 20), 50);
$$;
revoke all on function public.suggest_people(int) from public, anon;
grant execute on function public.suggest_people(int) to authenticated;

-- Quem (perfil público, adulto) está assistindo o mesmo anime agora
create or replace function public.watching_same(p_media int, p_limit int default 12)
returns table (user_id uuid, username text, display_name text, avatar_url text, progress int, following boolean)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.username, p.display_name, p.avatar_url, coalesce((e->>'p')::int, 0),
         exists (select 1 from public.follows f where f.follower = auth.uid() and f.followee = p.user_id and f.status = 'accepted')
    from public.profiles p,
         jsonb_array_elements(case when jsonb_typeof(p.snapshot->'entries') = 'array' then p.snapshot->'entries' else '[]'::jsonb end) e
   where (e->>'id')::int = p_media and e->>'s' = 'WATCHING'
     and p.user_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
     and (p.is_public or exists (select 1 from public.follows f where f.follower = auth.uid() and f.followee = p.user_id and f.status = 'accepted'))
     and not public.is_minor(p.user_id)
     and (auth.uid() is null or not public.is_minor(auth.uid()) or exists (select 1 from public.follows f where f.follower = auth.uid() and f.followee = p.user_id and f.status = 'accepted'))
     and not exists (select 1 from public.blocks b where (b.blocker = auth.uid() and b.blocked = p.user_id) or (b.blocker = p.user_id and b.blocked = auth.uid()))
   order by 6 desc, p.updated_at desc nulls last
   limit least(coalesce(p_limit, 12), 30);
$$;
revoke all on function public.watching_same(int, int) from public;
grant execute on function public.watching_same(int, int) to anon, authenticated;
