import { lazy, Suspense, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Check, Crown, EyeOff, Flag, Lock, LogOut, Pin, PinOff, Settings, Shield, Trash2, UserPlus, Users, X } from 'lucide-react';
import Avatar from '../components/Avatar';
import Badges from '../components/Badges';
import { displayName, ReportDialog, timeAgo } from '../components/Social';
import { RichText } from '../components/Reactions';
import { EmptyState, ErrorBox, Spinner } from '../components/ui';
import { t } from '../lib/i18n';
import { maskProfanity } from '../lib/profanity';
import { CLOUD_ENABLED } from '../lib/supabase';
import { useUI } from '../store/ui';
import { openAuth, useAccount } from '../sync/account';
import { useCloudUser } from '../sync/cloud';
import {
  clubRoomId,
  createPost,
  deletePost,
  getClub,
  hideClub,
  inviteToClub,
  joinClub,
  leaveClub,
  loadMembers,
  loadPosts,
  moderateMember,
  pinPost,
  reportClub,
  type Club,
  type ClubPost,
} from '../sync/clubs';
import { amIAdmin, type MiniProfile } from '../sync/social';
import { ClubBadge, ClubForm } from './Clubs';
import { FriendPicker } from './Messages';

const ChatRoom = lazy(() => import('./ChatRoom'));

export default function ClubPage() {
  const slug = useParams().slug ?? '';
  const user = useCloudUser((s) => s.user);
  const logged = !!user && !user.is_anonymous;
  const toast = useUI((s) => s.toast);
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('aba') as 'mural' | 'chat' | 'membros') ?? 'mural';
  const q = useQuery({ queryKey: ['club', slug, user?.id], queryFn: () => getClub(slug), enabled: CLOUD_ENABLED });
  const admin = useQuery({ queryKey: ['is-admin', user?.id], queryFn: amIAdmin, enabled: logged, staleTime: Infinity }).data === true;
  const [editing, setEditing] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!CLOUD_ENABLED) return <ErrorBox error={new Error(t('As contas ainda não foram ativadas neste site.'))} />;
  if (q.isLoading) return <Spinner className="mx-auto mt-10 h-8 w-8 text-pink" />;
  if (q.error) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />;
  const c = q.data;
  if (!c)
    return (
      <EmptyState jp="部活" title={t('Clube não encontrado.')}>
        <Link to="/clubes" className="manga-btn mt-3 !py-1.5 text-sm">
          {t('Ver clubes')}
        </Link>
      </EmptyState>
    );

  const member = c.my_role === 'owner' || c.my_role === 'mod' || c.my_role === 'member';
  const staff = c.my_role === 'owner' || c.my_role === 'mod' || admin;
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['club', slug] });
    qc.invalidateQueries({ queryKey: ['clubs'] });
    qc.invalidateQueries({ queryKey: ['clubs-mine'] });
  };
  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast(ok);
      refresh();
    } catch (e) {
      toast((e as Error).message, 'err');
    } finally {
      setBusy(false);
    }
  };
  const setTab = (x: string) => setParams(x === 'mural' ? {} : { aba: x }, { replace: true });

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* Capa */}
      <div className="panel overflow-hidden !p-0">
        <div className="h-24 border-b-2 border-black sm:h-32" style={{ background: c.media?.banner ? `center/cover url(${c.media.banner})` : `linear-gradient(135deg, ${c.color}, #1d1440)` }} />
        <div className="flex flex-wrap items-end gap-3 p-4 pt-0">
          <div className="-mt-8">
            <ClubBadge club={c} size={72} />
          </div>
          <div className="min-w-0 flex-1 pt-2">
            <h1 className="flex items-center gap-2 font-display text-2xl leading-tight">
              {c.name} {c.privacy === 'approval' && <Lock size={16} className="text-muted" aria-label={t('Precisa de aprovação')} />}
            </h1>
            <div className="text-xs font-bold text-muted">
              <Users size={12} className="mr-1 inline" />
              {t('{0} membros', c.member_count)} · {t('{0} posts', c.post_count)}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {!logged ? (
              <button className="manga-btn !py-1.5 text-sm" onClick={() => openAuth('signin')}>
                {t('Entrar no clube')}
              </button>
            ) : c.my_role === 'banned' ? (
              <span className="chip !text-xs text-red-300">{t('Você foi banido deste clube.')}</span>
            ) : c.my_role === 'pending' ? (
              <button className="manga-btn ghost !py-1.5 text-sm" disabled={busy} onClick={() => act(() => leaveClub(c.id), t('Pedido cancelado'))}>
                {t('Pedido enviado · cancelar')}
              </button>
            ) : member ? (
              <>
                <button className="manga-btn !py-1.5 text-sm" onClick={() => setInviting(true)}>
                  <UserPlus size={15} /> {t('Convidar amigos')}
                </button>
                {c.my_role === 'owner' && (
                  <button className="manga-btn ghost !p-2" onClick={() => setEditing(true)} aria-label={t('Editar clube')} title={t('Editar clube')}>
                    <Settings size={16} />
                  </button>
                )}
                <button
                  className="manga-btn ghost !p-2"
                  disabled={busy}
                  aria-label={t('Sair do clube')}
                  title={t('Sair do clube')}
                  onClick={() => window.confirm(c.my_role === 'owner' ? t('Sair do clube? Ele passa pro moderador ou membro mais antigo.') : t('Sair do clube?')) && act(() => leaveClub(c.id), t('Você saiu do clube'))}
                >
                  <LogOut size={16} />
                </button>
              </>
            ) : (
              <button className="manga-btn !py-1.5 text-sm" disabled={busy} onClick={() => act(async () => toast((await joinClub(c.id)) === 'pending' ? t('Pedido enviado! Aguarde a aprovação.') : t('Bem-vindo ao clube! 🎉')))}>
                {c.privacy === 'approval' ? t('Pedir pra entrar') : t('Entrar no clube')}
              </button>
            )}
            {logged && c.my_role !== 'owner' && (
              <button className="manga-btn ghost !p-2" onClick={() => setReporting(true)} aria-label={t('Denunciar clube')} title={t('Denunciar clube')}>
                <Flag size={16} />
              </button>
            )}
            {admin && (
              <button className="manga-btn ghost !p-2" onClick={() => act(() => hideClub(c.id, !c.hidden), c.hidden ? t('Clube visível de novo') : t('Clube escondido'))} title={c.hidden ? t('Mostrar clube') : t('Esconder clube (moderação)')} aria-label={t('Esconder clube (moderação)')}>
                <EyeOff size={16} />
              </button>
            )}
          </div>
        </div>
        {c.description && <p className="whitespace-pre-line break-words px-4 pb-4 text-sm text-muted">{c.description}</p>}
      </div>

      {/* Abas */}
      <div className="flex gap-2">
        {(
          [
            ['mural', t('Mural')],
            ['chat', t('Chat')],
            ['membros', t('Membros')],
          ] as const
        ).map(([k, label]) => (
          <button key={k} className={`chip ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'mural' ? (
        <Mural club={c} member={member} staff={staff} />
      ) : tab === 'chat' ? (
        member || admin ? (
          <Suspense fallback={<Spinner className="mx-auto mt-10 h-8 w-8 text-pink" />}>
            <ChatRoom room={clubRoomId(c.id)} title={c.name} embedded />
          </Suspense>
        ) : (
          <div className="panel p-6 text-center text-sm font-bold text-muted">{t('Entre no clube pra ver e participar do chat.')}</div>
        )
      ) : (
        <Members club={c} staff={staff} owner={c.my_role === 'owner' || admin} />
      )}

      {editing && <ClubForm club={c} onClose={() => setEditing(false)} onSaved={refresh} />}
      {inviting && (
        <InvitePicker
          onClose={() => setInviting(false)}
          onSend={async (ids) => {
            const n = await inviteToClub(c.id, ids);
            toast(n ? t('{0} convites enviados', n) : t('Ninguém novo pra convidar'));
          }}
        />
      )}
      {reporting && c.owner && (
        <ReportDialog user={{ user_id: c.owner, username: c.slug, display_name: c.name, avatar_url: null }} kind="club" onClose={() => setReporting(false)} submit={(reason, details) => reportClub(c.id, reason, details)} />
      )}
    </div>
  );
}

function InvitePicker({ onClose, onSend }: { onClose: () => void; onSend: (ids: string[]) => Promise<void> }) {
  // reaproveita o seletor de amigos: cada clique convida 1 amigo
  return <FriendPicker mode="add" onClose={onClose} onPick={(id) => onSend([id])} />;
}

function Mural({ club, member, staff }: { club: Club; member: boolean; staff: boolean }) {
  const user = useCloudUser((s) => s.user);
  const me = user && !user.is_anonymous ? user.id : '';
  const toast = useUI((s) => s.toast);
  const clean = useUI((s) => s.cleanText);
  const myUsername = useAccount((s) => s.profile?.username ?? null);
  const q = useQuery({ queryKey: ['club-posts', club.id, me], queryFn: () => loadPosts(club.id) });
  const [text, setText] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState<{ posts: ClubPost[]; profiles: Record<string, MiniProfile> }>({ posts: [], profiles: {} });
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const posts = [...(q.data?.posts ?? []), ...more.posts];
  const profiles = { ...(q.data?.profiles ?? {}), ...more.profiles };

  const post = async () => {
    setBusy(true);
    try {
      await createPost(club.id, text, spoiler);
      setText('');
      setSpoiler(false);
      setMore({ posts: [], profiles: {} });
      q.refetch();
    } catch (e) {
      toast((e as Error).message, 'err');
    } finally {
      setBusy(false);
    }
  };
  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      setMore({ posts: [], profiles: {} });
      q.refetch();
    } catch (e) {
      toast((e as Error).message, 'err');
    }
  };

  return (
    <div className="space-y-3">
      {member && (
        <div className="panel space-y-2 p-3">
          <textarea className="field min-h-20 text-sm" maxLength={2000} placeholder={t('Escreva algo pro clube… (use @ pra marcar alguém)')} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex items-center gap-2">
            <button className={`chip !py-0.5 !text-[11px] ${spoiler ? 'on' : ''}`} onClick={() => setSpoiler((v) => !v)}>
              ⚠ {t('Tem spoiler')}
            </button>
            <span className="ml-auto text-[11px] font-bold text-muted">{text.length}/2000</span>
            <button className="manga-btn !py-1.5 text-sm" disabled={busy || !text.trim()} onClick={post}>
              {busy ? <Spinner className="h-4 w-4" /> : t('Publicar')}
            </button>
          </div>
        </div>
      )}
      {q.isLoading ? (
        <Spinner className="mx-auto mt-6 h-7 w-7 text-pink" />
      ) : q.error ? (
        <ErrorBox error={q.error} onRetry={() => q.refetch()} />
      ) : !posts.length ? (
        <div className="panel p-6 text-center text-sm font-bold text-muted">{member ? t('O mural está vazio. Seja o primeiro a postar!') : t('Nada no mural ainda.')}</div>
      ) : (
        posts.map((p) => {
          const a = profiles[p.user_id];
          const hide = p.spoiler && p.user_id !== me && !revealed.has(p.id);
          return (
            <article key={p.id} className={`panel p-3 ${p.pinned ? 'border-yellow!' : ''} ${p.hidden ? 'opacity-50' : ''}`}>
              <div className="flex items-center gap-2">
                <Link to={a ? `/u/${a.username}` : '#'}>
                  <Avatar url={a?.avatar_url} name={displayName(a)} size={34} />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link to={a ? `/u/${a.username}` : '#'} className="font-extrabold hover:underline">
                    {displayName(a)}
                  </Link>{' '}
                  <Badges userId={a?.user_id} />
                  <div className="text-[11px] font-bold text-muted">
                    {p.pinned && (
                      <span className="mr-1 text-yellow">
                        <Pin size={11} className="inline" /> {t('fixado')} ·
                      </span>
                    )}
                    {timeAgo(p.created_at)}
                  </div>
                </div>
                {staff && (
                  <button className="rounded-md p-1.5 text-muted hover:bg-panel-2 hover:text-ink" title={p.pinned ? t('Desafixar') : t('Fixar no topo')} aria-label={p.pinned ? t('Desafixar') : t('Fixar no topo')} onClick={() => act(() => pinPost(p.id, !p.pinned))}>
                    {p.pinned ? <PinOff size={14} /> : <Pin size={14} />}
                  </button>
                )}
                {(staff || p.user_id === me) && (
                  <button className="rounded-md p-1.5 text-muted hover:bg-panel-2 hover:text-red-300" title={t('Apagar')} aria-label={t('Apagar')} onClick={() => window.confirm(t('Apagar este post?')) && act(() => deletePost(p.id))}>
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              <div className="relative mt-2">
                <p className={`whitespace-pre-line break-words text-sm leading-relaxed ${hide ? 'select-none blur-sm' : ''}`}>
                  <RichText text={clean ? maskProfanity(p.body) : p.body} me={myUsername} />
                </p>
                {hide && (
                  <button className="absolute inset-0 text-xs font-black text-yellow" onClick={() => setRevealed((s) => new Set(s).add(p.id))}>
                    ⚠ {t('Spoiler · mostrar')}
                  </button>
                )}
              </div>
            </article>
          );
        })
      )}
      {(q.data?.posts.length ?? 0) >= 20 && (
        <button
          className="manga-btn ghost mx-auto flex !py-1 text-xs"
          onClick={async () => {
            const last = posts.filter((p) => !p.pinned).at(-1);
            if (!last) return;
            const r = await loadPosts(club.id, last.created_at);
            setMore((m) => ({ posts: [...m.posts, ...r.posts], profiles: { ...m.profiles, ...r.profiles } }));
          }}
        >
          {t('Carregar mais')}
        </button>
      )}
    </div>
  );
}

function Members({ club, staff, owner }: { club: Club; staff: boolean; owner: boolean }) {
  const user = useCloudUser((s) => s.user);
  const toast = useUI((s) => s.toast);
  const q = useQuery({ queryKey: ['club-members', club.id, user?.id], queryFn: () => loadMembers(club.id) });
  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      if (ok) toast(ok);
      q.refetch();
    } catch (e) {
      toast((e as Error).message, 'err');
    }
  };
  if (q.isLoading) return <Spinner className="mx-auto mt-6 h-7 w-7 text-pink" />;
  if (q.error) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />;
  const list = q.data!.members;
  const p = q.data!.profiles;
  const pending = list.filter((m) => m.status === 'pending');
  const banned = list.filter((m) => m.status === 'banned');
  const active = list.filter((m) => m.status === 'member').sort((a, b) => ({ owner: 0, mod: 1, member: 2 })[a.role] - ({ owner: 0, mod: 1, member: 2 })[b.role]);

  const Row = ({ uid, children, role }: { uid: string; children?: React.ReactNode; role?: string }) => (
    <div className="flex items-center gap-3 p-2.5">
      <Link to={p[uid] ? `/u/${p[uid].username}` : '#'} className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar url={p[uid]?.avatar_url} name={displayName(p[uid])} size={36} />
        <span className="min-w-0">
          <span className="block truncate font-extrabold">{displayName(p[uid])}</span>
          {role && <span className="text-[11px] font-black text-pink">{role}</span>}
        </span>
      </Link>
      {children}
    </div>
  );
  const btn = (icon: React.ReactNode, label: string, onClick: () => void) => (
    <button className="rounded-md p-1.5 text-muted hover:bg-panel-2 hover:text-ink" title={label} aria-label={label} onClick={onClick}>
      {icon}
    </button>
  );

  return (
    <div className="space-y-4">
      {staff && pending.length > 0 && (
        <section className="panel divide-y-2 divide-line !p-0">
          <h3 className="p-3 font-display">{t('Pedidos pra entrar ({0})', pending.length)}</h3>
          {pending.map((m) => (
            <Row key={m.user_id} uid={m.user_id}>
              {btn(<Check size={16} />, t('Aceitar'), () => act(() => moderateMember(club.id, m.user_id, 'accept')))}
              {btn(<X size={16} />, t('Recusar'), () => act(() => moderateMember(club.id, m.user_id, 'reject')))}
            </Row>
          ))}
        </section>
      )}
      <section className="panel divide-y-2 divide-line !p-0">
        <h3 className="p-3 font-display">{t('{0} membros', active.length)}</h3>
        {active.map((m) => (
          <Row key={m.user_id} uid={m.user_id} role={m.role === 'owner' ? t('dono') : m.role === 'mod' ? t('moderador') : undefined}>
            {m.role === 'owner' && <Crown size={16} className="text-yellow" aria-hidden />}
            {staff && m.user_id !== user?.id && m.role !== 'owner' && (owner || m.role === 'member') && (
              <>
                {owner && (m.role === 'mod' ? btn(<Shield size={15} />, t('Tirar moderador'), () => act(() => moderateMember(club.id, m.user_id, 'demote'))) : btn(<Shield size={15} />, t('Tornar moderador'), () => act(() => moderateMember(club.id, m.user_id, 'promote'), t('Agora é moderador'))))}
                {owner && btn(<Crown size={15} />, t('Passar o clube pra essa pessoa'), () => window.confirm(t('Passar o clube pra {0}? Você vira moderador.', displayName(p[m.user_id]))) && act(() => moderateMember(club.id, m.user_id, 'transfer')))}
                {btn(<LogOut size={15} />, t('Remover do clube'), () => window.confirm(t('Remover {0} do clube?', displayName(p[m.user_id]))) && act(() => moderateMember(club.id, m.user_id, 'kick')))}
                {btn(<Ban size={15} />, t('Banir do clube'), () => window.confirm(t('Banir {0}? Os posts das últimas 24 h dessa pessoa somem.', displayName(p[m.user_id]))) && act(() => moderateMember(club.id, m.user_id, 'ban'), t('Banido do clube')))}
              </>
            )}
          </Row>
        ))}
      </section>
      {staff && banned.length > 0 && (
        <section className="panel divide-y-2 divide-line !p-0">
          <h3 className="p-3 font-display">{t('Banidos')}</h3>
          {banned.map((m) => (
            <Row key={m.user_id} uid={m.user_id}>
              <button className="manga-btn ghost !py-1 text-xs" onClick={() => act(() => moderateMember(club.id, m.user_id, 'unban'))}>
                {t('Desbanir')}
              </button>
            </Row>
          ))}
        </section>
      )}
    </div>
  );
}
