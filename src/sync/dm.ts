/**
 * Mensagens diretas (DM) e grupinhos de amigos.
 * Regras de quem pode falar com quem ficam no banco (supabase/dm.sql):
 * só amigos (os dois se seguem), adulto não conversa com menor, bloqueio corta a conversa.
 */
import type { RealtimeChannel } from '@supabase/supabase-js';
import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { t } from '../lib/i18n';
import { useCloudUser } from './cloud';
import { miniProfiles, type MiniProfile, type ReportReason } from './social';

export interface DmThread {
  id: string;
  kind: 'direct' | 'group';
  title: string | null;
  last_message_at: string | null;
  last_preview: string | null;
  last_sender: string | null;
  unread: number;
  muted: boolean;
  members: string[];
  can_write: boolean;
}
export interface DmMessage {
  id: number;
  thread_id: string;
  user_id: string;
  body: string;
  reply_to: number | null;
  created_at: string;
}

const sb = () => {
  if (!supabase) throw new Error(t('As contas ainda não foram ativadas neste site.'));
  return supabase;
};

export function dmError(e: { message?: string } | null) {
  const m = e?.message ?? '';
  if (/dm_not_allowed/.test(m)) return new Error(t('Vocês precisam se seguir pra conversar por mensagem.'));
  if (/group_size/.test(m)) return new Error(t('Um grupo tem de 3 a 20 pessoas.'));
  if (/community_paused/.test(m)) return new Error(t('A comunidade está pausada pela moderação. Tente de novo mais tarde.'));
  if (/\bmuted\b/.test(m)) return new Error(t('Você está silenciado pela moderação por um tempo.'));
  if (/hate_terms/.test(m)) return new Error(t('Sua mensagem tem termos ofensivos e não foi enviada.'));
  if (/rate_limited/.test(m)) return new Error(t('Devagar! Espere alguns segundos antes de mandar mais.'));
  if (/not_allowed|row-level security/i.test(m)) return new Error(t('Você não pode fazer isso nesta conversa.'));
  return new Error(m || t('Algo deu errado.'));
}

// ─── contador de não lidas (badge no menu) ───
export const useDm = create<{ unread: number }>(() => ({ unread: 0 }));

export async function refreshDmUnread() {
  const u = useCloudUser.getState().user;
  if (!supabase || !u || u.is_anonymous) return useDm.setState({ unread: 0 });
  const { data } = await supabase.rpc('dm_unread_total');
  useDm.setState({ unread: typeof data === 'number' ? data : 0 });
}

let inbox: RealtimeChannel | null = null;
let wiredFor: string | undefined;
/** Escuta mensagens novas em qualquer conversa sua (o banco só entrega as que você pode ver) */
export function wireDm() {
  if (!supabase) return;
  const sync = (id: string | undefined) => {
    if (id === wiredFor) return;
    wiredFor = id;
    if (inbox) supabase!.removeChannel(inbox);
    inbox = null;
    refreshDmUnread().catch(() => undefined);
    if (!id) return;
    inbox = supabase!
      .channel(`dm-inbox-${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'dm_messages' }, () => {
        refreshDmUnread().catch(() => undefined);
        inboxListeners.forEach((f) => f());
      })
      .subscribe();
  };
  const u = useCloudUser.getState().user;
  sync(u && !u.is_anonymous ? u.id : undefined);
  useCloudUser.subscribe((st) => sync(st.user && !st.user.is_anonymous ? st.user.id : undefined));
}
const inboxListeners = new Set<() => void>();
export function onInbox(f: () => void) {
  inboxListeners.add(f);
  return () => {
    inboxListeners.delete(f);
  };
}

// ─── conversas ───
export async function listThreads() {
  const { data, error } = await sb().rpc('dm_list');
  if (error) throw dmError(error);
  const threads = (data ?? []) as DmThread[];
  const profiles = await miniProfiles(threads.flatMap((x) => x.members));
  return { threads, profiles };
}

export async function getThread(id: string) {
  const [{ data: th, error }, { data: mem }] = await Promise.all([
    sb().from('dm_threads').select('*').eq('id', id).maybeSingle(),
    sb().from('dm_members').select('user_id,role,muted,last_read_at').eq('thread_id', id),
  ]);
  if (error) throw dmError(error);
  if (!th) return null;
  const members = (mem ?? []) as { user_id: string; role: 'owner' | 'member'; muted: boolean; last_read_at: string }[];
  const profiles = await miniProfiles(members.map((m) => m.user_id));
  return { thread: th as Omit<DmThread, 'unread' | 'muted' | 'members' | 'can_write'> & { created_by: string | null }, members, profiles };
}

export async function openDirect(userId: string) {
  const { data, error } = await sb().rpc('dm_open', { p_other: userId });
  if (error) throw dmError(error);
  return data as string;
}
export async function createGroup(title: string, members: string[]) {
  const { data, error } = await sb().rpc('dm_create_group', { p_title: title, p_members: members });
  if (error) throw dmError(error);
  return data as string;
}
export async function addMember(thread: string, user: string) {
  const { error } = await sb().rpc('dm_add_member', { p_thread: thread, p_user: user });
  if (error) throw dmError(error);
}
export async function leaveThread(thread: string) {
  const { error } = await sb().rpc('dm_leave', { p_thread: thread });
  if (error) throw dmError(error);
}
export async function renameGroup(thread: string, title: string) {
  const { error } = await sb().rpc('dm_rename', { p_thread: thread, p_title: title });
  if (error) throw dmError(error);
}
export async function setThreadMuted(thread: string, muted: boolean) {
  const { error } = await sb().rpc('dm_set_muted', { p_thread: thread, p_muted: muted });
  if (error) throw dmError(error);
}
export async function markRead(thread: string) {
  await sb().rpc('dm_read', { p_thread: thread });
  refreshDmUnread().catch(() => undefined);
}

// ─── mensagens ───
export async function loadDm(thread: string, before?: string) {
  let q = sb().from('dm_messages').select('*').eq('thread_id', thread).order('created_at', { ascending: false }).limit(50);
  if (before) q = q.lt('created_at', before);
  const { data, error } = await q;
  if (error) throw dmError(error);
  return ((data ?? []) as DmMessage[]).reverse();
}
export async function sendDm(thread: string, body: string, replyTo?: number | null) {
  const { data, error } = await sb().from('dm_messages').insert({ thread_id: thread, body: body.trim(), reply_to: replyTo ?? null }).select().single();
  if (error) throw dmError(error);
  return data as DmMessage;
}
export async function deleteDm(id: number) {
  const { error } = await sb().from('dm_messages').delete().eq('id', id);
  if (error) throw dmError(error);
}
export async function reportDm(id: number, reason: ReportReason, details?: string) {
  const { error } = await sb().rpc('dm_report', { p_message: id, p_reason: reason, p_details: details ?? null });
  if (error) throw dmError(error);
}

/** Tempo real da conversa aberta: mensagens novas/apagadas, quem está online e "digitando…" */
export function joinThread(
  thread: string,
  me: string,
  h: { onInsert: (m: DmMessage) => void; onDelete: (id: number) => void; onTyping: (userId: string) => void; onOnline: (ids: string[]) => void },
) {
  const client = sb();
  const ch = client.channel(`dm:${thread}`, { config: { presence: { key: me }, broadcast: { self: false } } });
  ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'dm_messages', filter: `thread_id=eq.${thread}` }, (p) => h.onInsert(p.new as DmMessage))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'dm_messages' }, (p) => {
      const id = (p.old as { id?: number }).id;
      if (id) h.onDelete(id);
    })
    .on('broadcast', { event: 'typing' }, (p) => {
      const uid = (p.payload as { u?: string })?.u;
      if (uid && uid !== me) h.onTyping(uid);
    })
    .on('presence', { event: 'sync' }, () => h.onOnline(Object.keys(ch.presenceState())))
    .subscribe(async (s) => {
      if (s === 'SUBSCRIBED') await ch.track({ at: Date.now() });
    });
  let last = 0;
  return {
    typing() {
      if (Date.now() - last < 2500) return;
      last = Date.now();
      ch.send({ type: 'broadcast', event: 'typing', payload: { u: me } }).catch(() => undefined);
    },
    leave() {
      client.removeChannel(ch);
    },
  };
}

export function threadName(th: { kind: string; title: string | null; members: string[] }, profiles: Record<string, MiniProfile>) {
  if (th.kind === 'group') return th.title || t('Grupo');
  const p = profiles[th.members[0]];
  return p ? p.display_name || p.username : t('Conversa');
}
