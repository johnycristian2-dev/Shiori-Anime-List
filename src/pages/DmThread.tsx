import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowLeft, Bell, BellOff, CornerUpLeft, Flag, LogOut, Pencil, Send, ShieldAlert, Trash2, UserPlus, X } from 'lucide-react';
import Avatar from '../components/Avatar';
import { ReportDialog, displayName } from '../components/Social';
import { ErrorBox, Spinner } from '../components/ui';
import { locale, t } from '../lib/i18n';
import { maskProfanity } from '../lib/profanity';
import { useUI } from '../store/ui';
import { useCloudUser } from '../sync/cloud';
import {
  addMember,
  deleteDm,
  getThread,
  joinThread,
  leaveThread,
  loadDm,
  markRead,
  renameGroup,
  reportDm,
  sendDm,
  setThreadMuted,
  type DmMessage,
} from '../sync/dm';
import { miniProfiles, type MiniProfile } from '../sync/social';
import { addReaction, loadReactions, removeReaction, toggleReaction, watchReactions, type Reaction, type ReactionMap } from '../sync/chat';
import { ReactionChips, ReactionPicker, RichText } from '../components/Reactions';
import { useAccount } from '../sync/account';
import { FriendPicker, GroupAvatar } from './Messages';

export default function DmThread() {
  const id = useParams().id ?? '';
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useUI((s) => s.toast);
  const user = useCloudUser((s) => s.user);
  const me = user && !user.is_anonymous ? user.id : '';
  const info = useQuery({ queryKey: ['dm-thread', id, me], queryFn: () => getThread(id), enabled: !!me });
  const [messages, setMessages] = useState<DmMessage[]>([]);
  const [profiles, setProfiles] = useState<Record<string, MiniProfile>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<DmMessage | null>(null);
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState<Record<string, number>>({});
  const [online, setOnline] = useState<string[]>([]);
  const [reporting, setReporting] = useState<DmMessage | null>(null);
  const [adding, setAdding] = useState(false);
  const [newBelow, setNewBelow] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const live = useRef<ReturnType<typeof joinThread> | null>(null);
  const [reactions, setReactions] = useState<ReactionMap>({});
  const ids = useRef(new Set<number>());
  const myUsername = useAccount((s) => s.profile?.username ?? null);

  const scrollDown = useCallback((smooth = false) => {
    const el = list.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    setNewBelow(0);
  }, []);

  useEffect(() => {
    if (info.data?.profiles) setProfiles((p) => ({ ...p, ...info.data!.profiles }));
  }, [info.data]);

  useEffect(() => {
    if (!me || !id) return;
    let alive = true;
    setLoading(true);
    setMessages([]);
    loadDm(id)
      .then((ms) => {
        if (!alive) return;
        setMessages(ms);
        setHasMore(ms.length === 50);
        loadReactions('dm_reactions', ms.map((m) => m.id)).then(setReactions).catch(() => undefined);
        setLoading(false);
        requestAnimationFrame(() => scrollDown());
        markRead(id).catch(() => undefined);
      })
      .catch((e) => alive && (setError(e), setLoading(false)));
    live.current = joinThread(id, me, {
      onInsert: async (m) => {
        if (!profilesRef.current[m.user_id]) {
          const ps = await miniProfiles([m.user_id]).catch(() => ({}));
          setProfiles((p) => ({ ...p, ...ps }));
        }
        setMessages((arr) => (arr.some((x) => x.id === m.id) ? arr : [...arr, m]));
        setTyping((tp) => {
          const n = { ...tp };
          delete n[m.user_id];
          return n;
        });
        if (document.visibilityState === 'visible') markRead(id).catch(() => undefined);
        if (atBottom.current) requestAnimationFrame(() => scrollDown(true));
        else setNewBelow((n) => n + 1);
      },
      onDelete: (mid) => setMessages((arr) => arr.filter((x) => x.id !== mid)),
      onTyping: (uid) => setTyping((tp) => ({ ...tp, [uid]: Date.now() })),
      onOnline: (ids) => setOnline(ids),
    });
    const stopReactions = watchReactions('dm_reactions', id, (kind, r) => {
      if (!ids.current.has(r.message_id)) return;
      setReactions((map) => (kind === 'add' ? addReaction(map, r) : removeReaction(map, r)));
    });
    const vis = () => document.visibilityState === 'visible' && markRead(id).catch(() => undefined);
    document.addEventListener('visibilitychange', vis);
    return () => {
      alive = false;
      live.current?.leave();
      live.current = null;
      stopReactions();
      document.removeEventListener('visibilitychange', vis);
      qc.invalidateQueries({ queryKey: ['dm-threads'] });
    };
  }, [id, me, scrollDown, qc]);

  const profilesRef = useRef(profiles);
  profilesRef.current = profiles;

  // "digitando…" some depois de 4 s sem sinal
  useEffect(() => {
    if (!Object.keys(typing).length) return;
    const tm = setInterval(() => {
      setTyping((tp) => Object.fromEntries(Object.entries(tp).filter(([, at]) => Date.now() - at < 4000)));
    }, 1000);
    return () => clearInterval(tm);
  }, [typing]);

  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);
  useEffect(() => {
    ids.current = new Set(messages.map((m) => m.id));
  }, [messages]);

  if (!me) return <ErrorBox error={new Error(t('Entre na sua conta primeiro.'))} />;
  if (info.isLoading) return <Spinner className="mx-auto mt-10 h-8 w-8 text-pink" />;
  if (info.error) return <ErrorBox error={info.error} />;
  if (!info.data) return <ErrorBox error={new Error(t('Conversa não encontrada.'))} />;

  const th = info.data.thread;
  const mine = info.data.members.find((m) => m.user_id === me);
  const others = info.data.members.filter((m) => m.user_id !== me).map((m) => m.user_id);
  const other = th.kind === 'direct' ? profiles[others[0]] : undefined;
  const name = th.kind === 'group' ? th.title || t('Grupo') : displayName(other);
  const onlineOthers = others.filter((x) => online.includes(x));
  const typingNames = Object.keys(typing)
    .filter((u) => u !== me)
    .map((u) => displayName(profiles[u]));

  const loadOlder = async () => {
    const el = list.current;
    const before = messages[0]?.created_at;
    if (!before) return;
    const prev = el?.scrollHeight ?? 0;
    const older = await loadDm(id, before);
    setMessages((arr) => [...older, ...arr]);
    loadReactions('dm_reactions', older.map((m) => m.id))
      .then((more) => setReactions((map) => ({ ...more, ...map })))
      .catch(() => undefined);
    setHasMore(older.length === 50);
    requestAnimationFrame(() => el && (el.scrollTop = el.scrollHeight - prev));
  };

  const react = async (mid: number, e: Reaction, on: boolean) => {
    const r = { message_id: mid, user_id: me, emoji: e };
    setReactions((map) => (on ? addReaction(map, r) : removeReaction(map, r)));
    try {
      await toggleReaction('dm_reactions', mid, e, on);
    } catch (err) {
      setReactions((map) => (on ? removeReaction(map, r) : addReaction(map, r)));
      toast((err as Error).message, 'err');
    }
  };
  const names = (uids: string[]) => uids.map((u) => (u === me ? t('você') : displayName(profiles[u]))).join(', ');

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const m = await sendDm(id, body, replyTo?.id);
      setMessages((arr) => (arr.some((x) => x.id === m.id) ? arr : [...arr, m]));
      setText('');
      setReplyTo(null);
      requestAnimationFrame(() => scrollDown(true));
    } catch (e) {
      toast((e as Error).message, 'err');
    } finally {
      setSending(false);
    }
  };

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      if (ok) toast(ok);
    } catch (e) {
      toast((e as Error).message, 'err');
    }
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-14rem)] max-w-3xl flex-col xl:h-[calc(100dvh-10rem)]">
      {/* Cabeçalho */}
      <div className="panel mb-3 flex items-center gap-3 p-3">
        <Link to="/mensagens" className="rounded-lg p-1.5 text-muted hover:bg-panel-2 hover:text-ink" aria-label={t('Voltar')}>
          <ArrowLeft size={18} />
        </Link>
        {th.kind === 'group' ? (
          <GroupAvatar ids={others} profiles={profiles} size={42} />
        ) : (
          <Link to={other ? `/u/${other.username}` : '#'} className="relative">
            <Avatar url={other?.avatar_url} name={displayName(other)} size={42} />
            {onlineOthers.length > 0 && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-panel bg-[#7cff8a]" />}
          </Link>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-lg leading-tight">{name}</h1>
          <div className="truncate text-xs font-bold text-muted">
            {typingNames.length
              ? t('{0} digitando…', typingNames.join(', '))
              : th.kind === 'group'
                ? t('{0} pessoas · {1} online', info.data.members.length, onlineOthers.length)
                : onlineOthers.length
                  ? t('online agora')
                  : other
                    ? `@${other.username}`
                    : ''}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            className="rounded-lg p-2 text-muted hover:bg-panel-2 hover:text-ink"
            title={mine?.muted ? t('Ativar avisos') : t('Silenciar conversa')}
            aria-label={mine?.muted ? t('Ativar avisos') : t('Silenciar conversa')}
            onClick={() => act(async () => (await setThreadMuted(id, !mine?.muted), info.refetch()), mine?.muted ? t('Avisos ativados') : t('Conversa silenciada'))}
          >
            {mine?.muted ? <BellOff size={17} /> : <Bell size={17} />}
          </button>
          {th.kind === 'group' && (
            <>
              <button className="rounded-lg p-2 text-muted hover:bg-panel-2 hover:text-ink" title={t('Adicionar amigo')} aria-label={t('Adicionar amigo')} onClick={() => setAdding(true)}>
                <UserPlus size={17} />
              </button>
              <button
                className="hidden rounded-lg p-2 text-muted hover:bg-panel-2 hover:text-ink sm:inline-flex"
                title={t('Renomear grupo')}
                aria-label={t('Renomear grupo')}
                onClick={() => {
                  const n = window.prompt(t('Novo nome do grupo'), th.title ?? '');
                  if (n && n.trim()) act(async () => (await renameGroup(id, n), info.refetch()));
                }}
              >
                <Pencil size={17} />
              </button>
            </>
          )}
          <button
            className="rounded-lg p-2 text-muted hover:bg-panel-2 hover:text-red-300"
            title={th.kind === 'group' ? t('Sair do grupo') : t('Apagar conversa da minha lista')}
            aria-label={th.kind === 'group' ? t('Sair do grupo') : t('Apagar conversa da minha lista')}
            onClick={() => {
              if (!window.confirm(th.kind === 'group' ? t('Sair do grupo?') : t('Tirar esta conversa da sua lista? Se a outra pessoa escrever de novo, ela volta.'))) return;
              act(async () => {
                await leaveThread(id);
                nav('/mensagens');
              });
            }}
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>

      {/* Mensagens */}
      <div className="panel relative flex min-h-0 flex-1 flex-col !p-0">
        <div
          ref={list}
          className="min-h-0 flex-1 overflow-y-auto p-3"
          onScroll={(e) => {
            const el = e.currentTarget;
            atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
            if (atBottom.current) setNewBelow(0);
          }}
        >
          {hasMore && (
            <button className="manga-btn ghost mx-auto mb-2 flex !py-1 text-xs" onClick={loadOlder}>
              {t('Carregar mensagens anteriores')}
            </button>
          )}
          {loading ? (
            <Spinner className="mx-auto mt-10 h-7 w-7 text-pink" />
          ) : error ? (
            <ErrorBox error={error} />
          ) : !messages.length ? (
            <div className="grid h-full place-items-center text-center">
              <div>
                <div className="font-jp text-5xl font-black text-pink/30">手紙</div>
                <p className="mt-2 text-sm font-bold text-muted">{th.kind === 'group' ? t('Grupo criado! Mande a primeira mensagem.') : t('Diga oi pra {0} 👋', displayName(other))}</p>
              </div>
            </div>
          ) : (
            messages.map((m, i) => {
              const prev = messages[i - 1];
              const own = m.user_id === me;
              const grouped = !!prev && prev.user_id === m.user_id && !m.reply_to && new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() < 3 * 60_000;
              const day = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
              const r = m.reply_to ? byId.get(m.reply_to) : undefined;
              return (
                <div key={m.id}>
                  {day && (
                    <div className="my-3 text-center text-[11px] font-black uppercase tracking-wider text-muted">
                      {new Date(m.created_at).toLocaleDateString(locale(), { weekday: 'short', day: '2-digit', month: 'short' })}
                    </div>
                  )}
                  <div className={`group flex items-end gap-2 ${own ? 'flex-row-reverse' : ''} ${grouped ? 'mt-0.5' : 'mt-3'}`}>
                    {!own && th.kind === 'group' && (
                      <span className="w-7 shrink-0">{!grouped && <Avatar url={profiles[m.user_id]?.avatar_url} name={displayName(profiles[m.user_id])} size={28} />}</span>
                    )}
                    <div className={`max-w-[78%] ${own ? 'items-end' : 'items-start'} flex flex-col`}>
                      {!own && th.kind === 'group' && !grouped && <span className="mb-0.5 ml-1 text-[11px] font-black text-pink">{displayName(profiles[m.user_id])}</span>}
                      {r && (
                        <div className="mb-0.5 max-w-full truncate rounded-lg border-l-4 border-pink bg-panel-2 px-2 py-1 text-[11px] text-muted">
                          <b>{displayName(profiles[r.user_id])}</b>: {r.body}
                        </div>
                      )}
                      <div
                        className={`whitespace-pre-wrap break-words rounded-2xl border-2 border-black px-3 py-2 text-sm shadow-[2px_2px_0_#000] ${own ? 'rounded-br-md bg-pink text-[var(--on-pink)]' : 'rounded-bl-md bg-panel-2'}`}
                        title={new Date(m.created_at).toLocaleString(locale())}
                      >
                        <RichText text={maskProfanity(m.body)} me={myUsername} />
                      </div>
                      <ReactionChips counts={reactions[m.id]} me={me} onToggle={(e, on) => react(m.id, e, on)} names={names} />
                    </div>
                    <div className="flex shrink-0 items-center opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                      <ReactionPicker onPick={(e) => react(m.id, e, !(reactions[m.id]?.[e] ?? []).includes(me))} />
                      <button className="rounded-md p-1.5 text-muted hover:bg-panel-2 hover:text-ink" aria-label={t('Responder')} title={t('Responder')} onClick={() => setReplyTo(m)}>
                        <CornerUpLeft size={14} />
                      </button>
                      {own ? (
                        <button className="rounded-md p-1.5 text-muted hover:bg-panel-2 hover:text-red-300" aria-label={t('Apagar')} title={t('Apagar')} onClick={() => act(async () => (await deleteDm(m.id), setMessages((a) => a.filter((x) => x.id !== m.id))))}>
                          <Trash2 size={14} />
                        </button>
                      ) : (
                        <button className="rounded-md p-1.5 text-muted hover:bg-panel-2 hover:text-red-300" aria-label={t('Denunciar')} title={t('Denunciar')} onClick={() => setReporting(m)}>
                          <Flag size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          {typingNames.length > 0 && (
            <div className="mt-2 flex items-center gap-1 text-xs font-bold text-muted">
              <span className="typing-dots" aria-hidden>
                <i />
                <i />
                <i />
              </span>
              {t('{0} digitando…', typingNames.join(', '))}
            </div>
          )}
        </div>
        {newBelow > 0 && (
          <button className="manga-btn absolute bottom-3 left-1/2 -translate-x-1/2 !py-1 text-xs" onClick={() => scrollDown(true)}>
            <ArrowDown size={13} /> {newBelow === 1 ? t('1 mensagem nova') : t('{0} mensagens novas', newBelow)}
          </button>
        )}
      </div>

      {/* Escrever */}
      <div className="mt-3">
        {th.kind === 'direct' && !others.length ? (
          <div className="panel p-3 text-sm font-bold text-muted">{t('A outra pessoa saiu desta conversa.')}</div>
        ) : (
          <div className="panel space-y-2 p-2.5">
            {replyTo && (
              <div className="flex items-center gap-2 rounded-lg bg-panel-2 px-2 py-1 text-xs">
                <CornerUpLeft size={12} className="text-pink" />
                <span className="min-w-0 flex-1 truncate">
                  {t('Respondendo a')} <b>{displayName(profiles[replyTo.user_id])}</b>: {replyTo.body}
                </span>
                <button onClick={() => setReplyTo(null)} aria-label={t('Cancelar')}>
                  <X size={13} />
                </button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <textarea
                className="field max-h-32 min-h-[2.75rem] flex-1 resize-none !py-2.5 text-sm"
                rows={1}
                maxLength={1000}
                placeholder={t('Mensagem…')}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (e.target.value) live.current?.typing();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <button className="manga-btn !h-11 !px-3.5" disabled={!text.trim() || sending} onClick={send} aria-label={t('Enviar')}>
                {sending ? <Spinner className="h-4 w-4" /> : <Send size={16} />}
              </button>
            </div>
          </div>
        )}
        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-muted">
          <ShieldAlert size={12} />
          {t('Nunca passe senha, endereço ou dados de pagamento. Recebeu algo estranho? Toque na bandeira pra denunciar.')}
        </p>
      </div>

      {reporting && profiles[reporting.user_id] && (
        <ReportDialog user={profiles[reporting.user_id]} kind="dm" onClose={() => setReporting(null)} submit={(reason, details) => reportDm(reporting.id, reason, details)} />
      )}
      {adding && (
        <FriendPicker
          mode="add"
          exclude={info.data.members.map((m) => m.user_id)}
          onClose={() => setAdding(false)}
          onPick={async (uid) => {
            await addMember(id, uid);
            await info.refetch();
            toast(t('Amigo adicionado ao grupo'));
          }}
        />
      )}
    </div>
  );
}
