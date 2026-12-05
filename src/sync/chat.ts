/**
 * Chats em tempo real: uma sala por anime/mangá, uma por temporada e a sala Geral.
 * Regras (quem lê, quem escreve, limites) ficam no banco: supabase/chat.sql.
 */
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { t } from '../lib/i18n';
import type { MediaType, Season } from '../types';
import { useCloudUser } from './cloud';
import { useAccount } from './account';
import { miniProfiles, type MiniProfile } from './social';

export interface RoomMedia {
  id: number;
  title: string;
  titleEnglish?: string | null;
  cover: string | null;
  type?: MediaType;
  country?: string | null;
  total?: number | null;
}
export interface Room {
  id: string;
  title: string;
  media: RoomMedia | null;
  message_count: number;
  last_message_at: string | null;
}
export interface ChatMessage {
  id: number;
  room_id: string;
  user_id: string;
  body: string;
  spoiler: boolean;
  episode: number | null;
  reply_to: number | null;
  hidden: boolean;
  created_at: string;
}

const sb = () => {
  if (!supabase) throw new Error(t('As contas ainda não foram ativadas neste site.'));
  return supabase;
};

function friendly(e: { message?: string } | null) {
  const m = e?.message ?? '';
  if (/new_account_links/.test(m)) return new Error(t('Contas novas só podem mandar links depois de 24 horas.'));
  if (/community_paused/.test(m)) return new Error(t('A comunidade está pausada pela moderação. Tente de novo mais tarde.'));
  if (/\bmuted\b/.test(m)) return new Error(t('Você está silenciado pela moderação por um tempo.'));
  if (/hate_terms/.test(m)) return new Error(t('Sua mensagem tem termos ofensivos e não foi enviada.'));
  if (/rate_limited/.test(m)) return new Error(t('Devagar! Espere alguns segundos antes de mandar mais.'));
  if (/duplicate_message/.test(m)) return new Error(t('Você acabou de mandar essa mesma mensagem.'));
  if (/row-level security|violates/i.test(m)) return new Error(t('Você não pode escrever neste chat agora.'));
  return new Error(m || t('Algo deu errado.'));
}

export const mediaRoomId = (id: number) => `media:${id}`;
export const seasonRoomId = (season: Season, year: number) => `season:${season}-${year}`;

export async function ensureRoom(id: string, title: string, media?: RoomMedia | null) {
  const { error } = await sb().rpc('ensure_room', { rid: id, rtitle: title, rmedia: media ?? null });
  if (error) throw friendly(error);
}

export async function getRoom(id: string) {
  const { data, error } = await sb().from('chat_rooms').select('*').eq('id', id).maybeSingle();
  if (error) throw friendly(error);
  return data as Room | null;
}

export async function listRooms() {
  const { data, error } = await sb().from('chat_rooms').select('*').not('last_message_at', 'is', null).not('id', 'like', 'club:%').order('last_message_at', { ascending: false }).limit(40);
  if (error) throw friendly(error);
  return (data ?? []) as Room[];
}

export async function roomsByIds(ids: string[]) {
  if (!ids.length) return [] as Room[];
  const { data } = await sb().from('chat_rooms').select('*').in('id', ids);
  return (data ?? []) as Room[];
}

export async function loadMessages(roomId: string, before?: string) {
  let q = sb().from('chat_messages').select('*').eq('room_id', roomId).order('created_at', { ascending: false }).limit(50);
  if (before) q = q.lt('created_at', before);
  const { data, error } = await q;
  if (error) throw friendly(error);
  const messages = ((data ?? []) as ChatMessage[]).reverse();
  return { messages, profiles: await authors(messages.map((m) => m.user_id)) };
}

/** Nome e foto de quem escreveu (logado: pelas regras de amizade; visitante: perfis públicos) */
export async function authors(ids: string[]): Promise<Record<string, MiniProfile>> {
  const u = useCloudUser.getState().user;
  if (u && !u.is_anonymous) return miniProfiles(ids);
  const uniq = [...new Set(ids)];
  if (!uniq.length) return {};
  const { data } = await sb().from('profiles').select('user_id,username,display_name,avatar_url').in('user_id', uniq);
  return Object.fromEntries(((data ?? []) as MiniProfile[]).map((p) => [p.user_id, p]));
}

export async function sendMessage(roomId: string, body: string, opts: { spoiler?: boolean; episode?: number | null; replyTo?: number | null } = {}) {
  const { data, error } = await sb()
    .from('chat_messages')
    .insert({ room_id: roomId, body: body.trim(), spoiler: !!opts.spoiler || opts.episode != null, episode: opts.episode ?? null, reply_to: opts.replyTo ?? null })
    .select()
    .single();
  if (error) throw friendly(error);
  return data as ChatMessage;
}

export async function deleteMessage(id: number) {
  const { error } = await sb().from('chat_messages').delete().eq('id', id);
  if (error) throw friendly(error);
}

export async function setMessageHidden(id: number, hidden: boolean) {
  const { error } = await sb().from('chat_messages').update({ hidden }).eq('id', id);
  if (error) throw friendly(error);
}

/** Moderador: silencia alguém em todos os chats por X horas */
export async function muteUser(userId: string, hours: number, reason?: string) {
  const until = new Date(Date.now() + hours * 3600_000).toISOString();
  const { error } = await sb().from('chat_mutes').upsert({ user_id: userId, until, reason: reason ?? null });
  if (error) throw friendly(error);
}

export async function myChatStatus() {
  const u = useCloudUser.getState().user;
  if (!supabase || !u || u.is_anonymous) return { minor: false, mutedUntil: null as string | null };
  const [minor, mute] = await Promise.all([supabase.rpc('i_am_minor'), supabase.from('chat_mutes').select('until').eq('user_id', u.id).maybeSingle()]);
  const until = (mute.data as { until: string } | null)?.until ?? null;
  return { minor: !!minor.data, mutedUntil: until && new Date(until) > new Date() ? until : null };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface PresenceUser {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

/**
 * Entra na sala em tempo real: novas mensagens, apagadas/ocultadas e quem está online.
 * Devolve uma função pra sair.
 */
export function joinRoom(
  roomId: string,
  handlers: {
    onInsert: (m: ChatMessage) => void;
    onUpdate: (m: ChatMessage) => void;
    onDelete: (id: number) => void;
    onPresence: (users: PresenceUser[], guests: number) => void;
    onTyping?: (userId: string) => void;
  },
) {
  const client = sb();
  const u = useCloudUser.getState().user;
  const me = u && !u.is_anonymous ? useAccount.getState().profile : null;
  const key = me?.user_id ?? `guest-${Math.random().toString(36).slice(2, 10)}`;
  const channel: RealtimeChannel = client.channel(`room:${roomId}`, { config: { presence: { key } } });
  channel
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `room_id=eq.${roomId}` }, (p) => handlers.onInsert(p.new as ChatMessage))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_messages', filter: `room_id=eq.${roomId}` }, (p) => handlers.onUpdate(p.new as ChatMessage))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'chat_messages' }, (p) => {
      const id = (p.old as { id?: number }).id;
      if (id) handlers.onDelete(id);
    })
    .on('broadcast', { event: 'typing' }, (p) => {
      const uid = (p.payload as { u?: string })?.u;
      if (uid && UUID_RE.test(uid) && uid !== me?.user_id) handlers.onTyping?.(uid);
    })
    .on('presence', { event: 'sync' }, async () => {
      // Presença é anunciada pelo próprio navegador, então não confiamos no nome/foto que vem nela:
      // só no id, e o perfil vem do banco (assim ninguém aparece como "Admin" com foto falsa).
      const state = channel.presenceState<{ user_id?: string; guest?: boolean }>();
      const all = Object.values(state).map((arr) => arr[0]);
      const ids = [...new Set(all.map((x) => x.user_id).filter((id): id is string => !!id && UUID_RE.test(id)))].slice(0, 100);
      const guests = all.filter((x) => !x.user_id || !UUID_RE.test(x.user_id)).length;
      const profiles = ids.length ? await miniProfiles(ids).catch(() => ({}) as Record<string, MiniProfile>) : {};
      const users = ids.map((id) => profiles[id]).filter(Boolean).map((p) => ({ user_id: p.user_id, username: p.username, display_name: p.display_name, avatar_url: p.avatar_url }));
      handlers.onPresence(users, guests);
    })
    .subscribe(async (status) => {
      if (status !== 'SUBSCRIBED') return;
      await channel.track(
        me ? { user_id: me.user_id } : { guest: true },
      );
    });
  let last = 0;
  const leave = () => {
    client.removeChannel(channel);
  };
  /** avisa a sala que você está digitando (no máximo a cada 2,5 s) */
  leave.typing = () => {
    if (!me || Date.now() - last < 2500) return;
    last = Date.now();
    channel.send({ type: 'broadcast', event: 'typing', payload: { u: me.user_id } }).catch(() => undefined);
  };
  return leave;
}

// ─── reações com emoji ───
export const REACTIONS = ['❤️', '😂', '😮', '😢', '🔥', '👍', '👀', '💀'] as const;
export type Reaction = (typeof REACTIONS)[number];
/** contagem por mensagem: { [msgId]: { '❤️': ['user1', 'user2'] } } */
export type ReactionMap = Record<number, Partial<Record<Reaction, string[]>>>;

export function addReaction(map: ReactionMap, r: { message_id: number; user_id: string; emoji: string }): ReactionMap {
  const cur = map[r.message_id] ?? {};
  const list = cur[r.emoji as Reaction] ?? [];
  if (list.includes(r.user_id)) return map;
  return { ...map, [r.message_id]: { ...cur, [r.emoji]: [...list, r.user_id] } };
}
export function removeReaction(map: ReactionMap, r: { message_id: number; user_id: string; emoji: string }): ReactionMap {
  const cur = map[r.message_id];
  if (!cur?.[r.emoji as Reaction]) return map;
  const list = cur[r.emoji as Reaction]!.filter((u) => u !== r.user_id);
  const next = { ...cur, [r.emoji]: list };
  if (!list.length) delete next[r.emoji as Reaction];
  return { ...map, [r.message_id]: next };
}

export async function loadReactions(table: 'chat_reactions' | 'dm_reactions', ids: number[]): Promise<ReactionMap> {
  if (!ids.length || !supabase) return {};
  const { data } = await supabase.from(table).select('message_id,user_id,emoji').in('message_id', ids).limit(2000);
  let map: ReactionMap = {};
  for (const r of (data ?? []) as { message_id: number; user_id: string; emoji: string }[]) map = addReaction(map, r);
  return map;
}

export async function toggleReaction(table: 'chat_reactions' | 'dm_reactions', messageId: number, emoji: Reaction, on: boolean) {
  const q = sb().from(table);
  const { error } = on ? await q.insert({ message_id: messageId, emoji }) : await q.delete().eq('message_id', messageId).eq('emoji', emoji).eq('user_id', useCloudUser.getState().user?.id ?? '');
  if (error && !/duplicate key/.test(error.message)) throw friendly(error);
}

/** Escuta reações novas/tiradas (o filtro por mensagem é feito por quem chama) */
export function watchReactions(table: 'chat_reactions' | 'dm_reactions', key: string, onChange: (kind: 'add' | 'remove', r: { message_id: number; user_id: string; emoji: string }) => void) {
  const client = sb();
  const ch = client
    .channel(`${table}:${key}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table }, (p) => onChange('add', p.new as never))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table }, (p) => onChange('remove', p.old as never))
    .subscribe();
  return () => {
    client.removeChannel(ch);
  };
}

/** @apelido vira link pro perfil */
export const MENTION_RE = /(@[A-Za-z0-9_]{3,20})/g;
