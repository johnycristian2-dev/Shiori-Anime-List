import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BellOff, Check, MessageCirclePlus, Search, Users, X } from 'lucide-react';
import Avatar from '../components/Avatar';
import { timeAgo } from '../components/Social';
import { EmptyState, ErrorBox, SectionTitle, Spinner } from '../components/ui';
import { t } from '../lib/i18n';
import { CLOUD_ENABLED } from '../lib/supabase';
import { useUI } from '../store/ui';
import { openAuth } from '../sync/account';
import { useCloudUser } from '../sync/cloud';
import { createGroup, listThreads, onInbox, openDirect, threadName } from '../sync/dm';
import { myConnections, type MiniProfile } from '../sync/social';

/** Lista de conversas (DM) */
export default function Messages() {
  const user = useCloudUser((s) => s.user);
  const logged = !!user && !user.is_anonymous;
  const q = useQuery({ queryKey: ['dm-threads', user?.id], queryFn: listThreads, enabled: logged && CLOUD_ENABLED });
  const [picker, setPicker] = useState<null | 'direct' | 'group'>(null);
  const [filter, setFilter] = useState('');
  useEffect(() => onInbox(() => q.refetch()), [q]);

  if (!CLOUD_ENABLED) return <ErrorBox error={new Error(t('As contas ainda não foram ativadas neste site.'))} />;
  if (!logged)
    return (
      <EmptyState jp="手紙" title={t('Entre pra conversar com seus amigos')}>
        <button className="manga-btn mt-3" onClick={() => openAuth('signin')}>
          {t('Entrar')}
        </button>
      </EmptyState>
    );

  const items = (q.data?.threads ?? []).filter((th) => !filter.trim() || threadName(th, q.data!.profiles).toLowerCase().includes(filter.trim().toLowerCase()));

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <SectionTitle
        jp="手紙"
        title={t('Mensagens')}
        action={
        <div className="flex gap-2">
          <button className="manga-btn !py-1.5 text-sm" onClick={() => setPicker('direct')}>
            <MessageCirclePlus size={16} /> {t('Nova conversa')}
          </button>
          <button className="manga-btn ghost !py-1.5 text-sm" onClick={() => setPicker('group')}>
            <Users size={16} /> {t('Novo grupo')}
          </button>
        </div>
        }
      />
      {!!q.data?.threads.length && (
        <label className="field flex items-center gap-2 !py-2">
          <Search size={15} className="text-muted" />
          <input className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder={t('Procurar conversa')} value={filter} onChange={(e) => setFilter(e.target.value)} />
        </label>
      )}
      {q.isLoading ? (
        <Spinner className="mx-auto mt-10 h-8 w-8 text-pink" />
      ) : q.error ? (
        <ErrorBox error={q.error} onRetry={() => q.refetch()} />
      ) : !q.data?.threads.length ? (
        <EmptyState jp="手紙" title={t('Nenhuma conversa ainda')}>
          <p className="text-sm text-muted">{t('Você pode mandar mensagem pra quem te segue de volta. Encontre gente em Amigos.')}</p>
          <div className="mt-3 flex justify-center gap-2">
            <button className="manga-btn !py-1.5 text-sm" onClick={() => setPicker('direct')}>
              {t('Começar uma conversa')}
            </button>
            <Link to="/amigos" className="manga-btn ghost !py-1.5 text-sm">
              {t('Achar amigos')}
            </Link>
          </div>
        </EmptyState>
      ) : (
        <div className="panel divide-y-2 divide-line !p-0">
          {items.map((th) => {
            const p = q.data!.profiles;
            const other = th.kind === 'direct' ? p[th.members[0]] : null;
            const fromMe = th.last_sender === user!.id;
            const who = th.kind === 'group' && th.last_sender && !fromMe ? (p[th.last_sender]?.display_name || p[th.last_sender]?.username || '') + ': ' : '';
            return (
              <Link key={th.id} to={`/mensagens/${th.id}`} className="flex items-center gap-3 p-3 transition hover:bg-panel-2">
                {th.kind === 'group' ? (
                  <GroupAvatar ids={th.members} profiles={p} />
                ) : (
                  <Avatar url={other?.avatar_url} name={other?.display_name || other?.username} size={46} />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`truncate ${th.unread ? 'font-black' : 'font-extrabold'}`}>{threadName(th, p)}</span>
                    {th.muted && <BellOff size={12} className="shrink-0 text-muted" aria-label={t('Silenciada')} />}
                    {th.last_message_at && <span className="ml-auto shrink-0 text-[11px] font-bold text-muted">{timeAgo(th.last_message_at)}</span>}
                  </div>
                  <div className={`truncate text-sm ${th.unread ? 'font-bold text-ink' : 'text-muted'}`}>
                    {th.last_preview ? `${fromMe ? t('Você: ') : who}${th.last_preview}` : th.kind === 'group' ? t('{0} pessoas', th.members.length + 1) : t('Diga oi 👋')}
                  </div>
                </div>
                {th.unread > 0 && (
                  <span className="grid h-6 min-w-6 place-items-center rounded-full border-2 border-black bg-pink px-1.5 text-xs font-black text-[var(--on-pink)]">{th.unread > 99 ? '99+' : th.unread}</span>
                )}
              </Link>
            );
          })}
        </div>
      )}
      <p className="text-center text-[11px] font-bold text-muted">{t('Só amigos (quem se segue dos dois lados) podem trocar mensagens. A moderação não lê suas conversas, só mensagens denunciadas.')}</p>
      {picker && <FriendPicker mode={picker} onClose={() => setPicker(null)} />}
    </div>
  );
}

export function GroupAvatar({ ids, profiles, size = 46 }: { ids: string[]; profiles: Record<string, MiniProfile>; size?: number }) {
  const [a, b] = ids;
  return (
    <span className="relative shrink-0" style={{ width: size, height: size }}>
      <Avatar url={profiles[a]?.avatar_url} name={profiles[a]?.display_name || profiles[a]?.username} size={Math.round(size * 0.68)} className="absolute left-0 top-0" />
      <Avatar url={profiles[b]?.avatar_url} name={profiles[b]?.display_name || profiles[b]?.username} size={Math.round(size * 0.68)} className="absolute bottom-0 right-0 !border-panel" />
    </span>
  );
}

/** Escolher amigo(s) pra conversa nova ou grupo */
export function FriendPicker({ mode, onClose, exclude = [], onPick }: { mode: 'direct' | 'group' | 'add'; onClose: () => void; exclude?: string[]; onPick?: (id: string) => Promise<void> }) {
  const nav = useNavigate();
  const toast = useUI((s) => s.toast);
  const q = useQuery({ queryKey: ['my-connections'], queryFn: myConnections });
  const [sel, setSel] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(false);
  const friends = useMemo(() => {
    const p = q.data?.profiles ?? {};
    return (q.data?.friends ?? [])
      .filter((id) => !exclude.includes(id) && p[id])
      .map((id) => p[id])
      .filter((x) => !filter.trim() || `${x.display_name ?? ''} ${x.username}`.toLowerCase().includes(filter.trim().toLowerCase()));
  }, [q.data, filter, exclude]);

  const go = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast((e as Error).message, 'err');
    } finally {
      setBusy(false);
    }
  };
  const pick = (id: string) => {
    if (mode === 'direct') return go(async () => nav(`/mensagens/${await openDirect(id)}`));
    if (mode === 'add' && onPick) return go(async () => (await onPick(id), onClose()));
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 19 ? s : [...s, id]));
  };

  return createPortal(
    <div className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className="panel pop-in flex max-h-[85dvh] w-full max-w-md flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="section-title font-display text-xl">{mode === 'group' ? t('Novo grupo') : mode === 'add' ? t('Adicionar ao grupo') : t('Nova conversa')}</h2>
          <button className="manga-btn ghost !p-1.5" onClick={onClose} aria-label={t('Fechar')}>
            <X size={16} />
          </button>
        </div>
        {mode === 'group' && <input className="field text-sm" maxLength={60} placeholder={t('Nome do grupo (ex.: Galera do isekai)')} value={title} onChange={(e) => setTitle(e.target.value)} />}
        <label className="field flex items-center gap-2 !py-2">
          <Search size={15} className="text-muted" />
          <input className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder={t('Procurar amigo')} value={filter} onChange={(e) => setFilter(e.target.value)} autoFocus />
        </label>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {q.isLoading ? (
            <Spinner className="mx-auto my-6 h-7 w-7 text-pink" />
          ) : !friends.length ? (
            <p className="py-6 text-center text-sm font-bold text-muted">
              {q.data?.friends.length ? t('Ninguém com esse nome.') : t('Você ainda não tem amigos que se seguem dos dois lados. Siga alguém e peça pra te seguir de volta.')}
            </p>
          ) : (
            friends.map((p) => {
              const on = sel.includes(p.user_id);
              return (
                <button key={p.user_id} className={`flex w-full items-center gap-3 rounded-[var(--radius-sm)] p-2 text-left hover:bg-panel-2 ${on ? 'bg-panel-2' : ''}`} disabled={busy} onClick={() => pick(p.user_id)}>
                  <Avatar url={p.avatar_url} name={p.display_name || p.username} size={38} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-extrabold">{p.display_name || p.username}</span>
                    <span className="block truncate text-xs text-muted">@{p.username}</span>
                  </span>
                  {mode === 'group' && <span className={`grid h-6 w-6 place-items-center rounded-md border-2 border-black ${on ? 'bg-pink text-[var(--on-pink)]' : 'bg-panel'}`}>{on && <Check size={14} />}</span>}
                </button>
              );
            })
          )}
        </div>
        {mode === 'group' && (
          <button
            className="manga-btn w-full justify-center"
            disabled={busy || sel.length < 2 || !title.trim()}
            onClick={() => go(async () => nav(`/mensagens/${await createGroup(title, sel)}`))}
          >
            {busy ? <Spinner className="h-4 w-4" /> : <Users size={16} />} {t('Criar grupo com {0} amigos', sel.length)}
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
