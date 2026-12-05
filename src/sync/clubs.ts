/**
 * Clubes: comunidades criadas pelos usuários, com mural, chat próprio e membros.
 * Regras (quem entra, quem modera, limites) ficam no banco: supabase/clubs.sql.
 */
import { supabase } from '../lib/supabase';
import { t } from '../lib/i18n';
import { miniProfiles, type MiniProfile, type ReportReason } from './social';

export interface ClubMedia {
  id: number;
  title: string;
  cover: string | null;
  banner?: string | null;
}
export interface Club {
  id: string;
  slug: string;
  name: string;
  description: string;
  emoji: string;
  color: string;
  media: ClubMedia | null;
  privacy: 'open' | 'approval';
  member_count: number;
  post_count: number;
  last_activity_at: string;
  my_role: 'owner' | 'mod' | 'member' | 'pending' | 'banned' | null;
  owner?: string | null;
  created_at?: string;
  hidden?: boolean;
}
export interface ClubPost {
  id: number;
  club_id: string;
  user_id: string;
  body: string;
  spoiler: boolean;
  pinned: boolean;
  hidden: boolean;
  created_at: string;
}
export interface ClubMember {
  user_id: string;
  role: 'owner' | 'mod' | 'member';
  status: 'member' | 'pending' | 'banned';
  joined_at: string;
}

const sb = () => {
  if (!supabase) throw new Error(t('As contas ainda não foram ativadas neste site.'));
  return supabase;
};

export function clubError(e: { message?: string } | null) {
  const m = e?.message ?? '';
  if (/slug_taken/.test(m)) return new Error(t('Esse endereço de clube já existe. Escolha outro.'));
  if (/bad_slug/.test(m)) return new Error(t('O endereço precisa ter de 3 a 40 letras, números ou hífen.'));
  if (/club_limit/.test(m)) return new Error(t('Você chegou no limite de clubes.'));
  if (/new_account/.test(m)) return new Error(t('Contas novas podem criar clube depois de 1 dia.'));
  if (/\bminor\b/.test(m)) return new Error(t('Para sua segurança, quem tem menos de 18 anos pode entrar em clubes e ler, mas não criar nem escrever.'));
  if (/banned/.test(m)) return new Error(t('Você foi banido deste clube.'));
  if (/community_paused/.test(m)) return new Error(t('A comunidade está pausada pela moderação. Tente de novo mais tarde.'));
  if (/\bmuted\b/.test(m)) return new Error(t('Você está silenciado pela moderação por um tempo.'));
  if (/hate_terms/.test(m)) return new Error(t('Tem termos ofensivos no texto.'));
  if (/rate_limited/.test(m)) return new Error(t('Devagar! Espere alguns segundos antes de mandar mais.'));
  if (/not_allowed|row-level security/i.test(m)) return new Error(t('Você não pode fazer isso neste clube.'));
  if (/not_found/.test(m)) return new Error(t('Clube não encontrado.'));
  return new Error(m || t('Algo deu errado.'));
}

export const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

export async function listClubs(q?: string, mine = false) {
  const { data, error } = await sb().rpc('club_list', { p_q: q || null, p_mine: mine, p_limit: 60 });
  if (error) throw clubError(error);
  return (data ?? []) as Club[];
}

export async function getClub(slug: string) {
  const { data, error } = await sb().from('clubs').select('*').eq('slug', slug).maybeSingle();
  if (error) throw clubError(error);
  if (!data) return null;
  const { data: role } = await sb().rpc('club_role', { p_club: data.id }).then(
    (r) => r,
    () => ({ data: null }),
  );
  return { ...(data as Club), my_role: (role as Club['my_role']) ?? null };
}

export async function createClub(p: { name: string; slug: string; description: string; emoji: string; color: string; privacy: 'open' | 'approval'; media?: ClubMedia | null }) {
  const { data, error } = await sb().rpc('club_create', {
    p_name: p.name,
    p_slug: p.slug,
    p_description: p.description,
    p_emoji: p.emoji,
    p_color: p.color,
    p_privacy: p.privacy,
    p_media: p.media ?? null,
  });
  if (error) throw clubError(error);
  return data as string;
}
export async function updateClub(id: string, p: { name: string; description: string; emoji: string; color: string; privacy: 'open' | 'approval'; media?: ClubMedia | null }) {
  const { error } = await sb().rpc('club_update', { p_club: id, p_name: p.name, p_description: p.description, p_emoji: p.emoji, p_color: p.color, p_privacy: p.privacy, p_media: p.media ?? null });
  if (error) throw clubError(error);
}
export async function joinClub(id: string) {
  const { data, error } = await sb().rpc('club_join', { p_club: id });
  if (error) throw clubError(error);
  return data as 'member' | 'pending';
}
export async function leaveClub(id: string) {
  const { error } = await sb().rpc('club_leave', { p_club: id });
  if (error) throw clubError(error);
}
export async function moderateMember(club: string, user: string, action: 'accept' | 'reject' | 'kick' | 'ban' | 'unban' | 'promote' | 'demote' | 'transfer') {
  const { error } = await sb().rpc('club_moderate', { p_club: club, p_user: user, p_action: action });
  if (error) throw clubError(error);
}
export async function inviteToClub(club: string, users: string[]) {
  const { data, error } = await sb().rpc('club_invite', { p_club: club, p_users: users });
  if (error) throw clubError(error);
  return (data as number) ?? 0;
}
export async function reportClub(club: string, reason: ReportReason, details?: string) {
  const { error } = await sb().rpc('club_report', { p_club: club, p_reason: reason, p_details: details ?? null });
  if (error) throw clubError(error);
}

export async function loadMembers(club: string) {
  const { data, error } = await sb().from('club_members').select('user_id,role,status,joined_at').eq('club_id', club).order('joined_at').limit(500);
  if (error) throw clubError(error);
  const members = (data ?? []) as ClubMember[];
  return { members, profiles: await miniProfiles(members.map((m) => m.user_id)) };
}

export async function loadPosts(club: string, before?: string) {
  let q = sb().from('club_posts').select('*').eq('club_id', club).order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(20);
  if (before) q = q.lt('created_at', before).eq('pinned', false);
  const { data, error } = await q;
  if (error) throw clubError(error);
  const posts = (data ?? []) as ClubPost[];
  return { posts, profiles: await miniProfiles(posts.map((p) => p.user_id)) };
}
export async function createPost(club: string, body: string, spoiler: boolean) {
  const { data, error } = await sb().from('club_posts').insert({ club_id: club, body: body.trim(), spoiler }).select().single();
  if (error) throw clubError(error);
  return data as ClubPost;
}
export async function deletePost(id: number) {
  const { error } = await sb().from('club_posts').delete().eq('id', id);
  if (error) throw clubError(error);
}
export async function pinPost(id: number, pinned: boolean) {
  const { error } = await sb().rpc('club_pin', { p_post: id, p_pinned: pinned });
  if (error) throw clubError(error);
}
export async function hideClub(id: string, hidden: boolean) {
  const { error } = await sb().rpc('admin_club_hide', { p_club: id, p_hidden: hidden });
  if (error) throw clubError(error);
}

export const clubRoomId = (id: string) => `club:${id}`;
export type { MiniProfile };
