import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Lock, Plus, Search, Users, X } from 'lucide-react';
import { EmptyState, ErrorBox, SectionTitle, Spinner } from '../components/ui';
import { timeAgo } from '../components/Social';
import { t } from '../lib/i18n';
import { CLOUD_ENABLED } from '../lib/supabase';
import { useUI } from '../store/ui';
import { openAuth } from '../sync/account';
import { useCloudUser } from '../sync/cloud';
import { createClub, listClubs, slugify, updateClub, type Club, type ClubMedia } from '../sync/clubs';

export const CLUB_EMOJIS = ['栞', '🔥', '⚔️', '🌸', '🍜', '🎮', '👻', '🐉', '🌙', '🚀', '💀', '🎵', '📚', '🏐', '🤖', '✨'];
export const CLUB_COLORS = ['#cbb2ff', '#ff5fa2', '#3de2ff', '#ffe14d', '#7cff8a', '#ff8a3d', '#ff5f6d', '#9aa4ff'];

export function ClubBadge({ club, size = 56 }: { club: Pick<Club, 'emoji' | 'color' | 'media'>; size?: number }) {
  return club.media?.cover ? (
    <img src={club.media.cover} alt="" loading="lazy" decoding="async" className="shrink-0 rounded-[var(--radius-sm)] border-2 border-black object-cover" style={{ width: size * 0.75, height: size }} />
  ) : (
    <span className="grid shrink-0 place-items-center rounded-[var(--radius-sm)] border-2 border-black font-jp font-black text-[#1a1240] shadow-[2px_2px_0_#000]" style={{ width: size, height: size, background: club.color, fontSize: size * 0.48 }}>
      {club.emoji}
    </span>
  );
}

function ClubCard({ c }: { c: Club }) {
  return (
    <Link to={`/clubes/${c.slug}`} className="panel group flex gap-3 p-3 transition hover:-translate-y-0.5 hover:border-pink">
      <ClubBadge club={c} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate font-extrabold group-hover:text-pink">{c.name}</span>
          {c.privacy === 'approval' && <Lock size={12} className="shrink-0 text-muted" aria-label={t('Precisa de aprovação')} />}
        </div>
        <p className="line-clamp-2 text-xs text-muted">{c.description || t('Sem descrição')}</p>
        <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] font-bold text-muted">
          <span>
            <Users size={11} className="mr-0.5 inline" />
            {t('{0} membros', c.member_count)}
          </span>
          <span>{t('ativo {0}', timeAgo(c.last_activity_at))}</span>
          {c.my_role && c.my_role !== 'banned' && <span className="text-pink">{c.my_role === 'pending' ? t('pedido enviado') : t('você participa')}</span>}
        </div>
      </div>
    </Link>
  );
}

export default function Clubs() {
  const user = useCloudUser((s) => s.user);
  const logged = !!user && !user.is_anonymous;
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const all = useQuery({ queryKey: ['clubs', q.trim()], queryFn: () => listClubs(q.trim()), enabled: CLOUD_ENABLED });
  const mine = useQuery({ queryKey: ['clubs-mine', user?.id], queryFn: () => listClubs('', true), enabled: CLOUD_ENABLED && logged });

  if (!CLOUD_ENABLED) return <ErrorBox error={new Error(t('As contas ainda não foram ativadas neste site.'))} />;
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <SectionTitle
        jp="部活"
        title={t('Clubes')}
        action={
          <button className="manga-btn !py-1.5 text-sm" onClick={() => (logged ? setCreating(true) : openAuth('signin'))}>
            <Plus size={16} /> {t('Criar clube')}
          </button>
        }
      />
      <p className="-mt-4 text-sm text-muted">{t('Comunidades da galera: um mural, um chat só do clube e gente que curte o mesmo que você.')}</p>

      {logged && !!mine.data?.length && (
        <section>
          <h3 className="mb-2 font-display text-lg">{t('Meus clubes')}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {mine.data.map((c) => (
              <ClubCard key={c.id} c={c} />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg">{q.trim() ? t('Resultados') : t('Em alta')}</h3>
          <label className="field flex w-full items-center gap-2 !py-2 sm:w-72">
            <Search size={15} className="text-muted" />
            <input className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder={t('Procurar clube')} value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
        {all.isLoading ? (
          <Spinner className="mx-auto mt-8 h-8 w-8 text-pink" />
        ) : all.error ? (
          <ErrorBox error={all.error} onRetry={() => all.refetch()} />
        ) : !all.data?.length ? (
          <EmptyState jp="部活" title={q.trim() ? t('Nenhum clube com esse nome') : t('Nenhum clube ainda. Que tal criar o primeiro?')}>
            <button className="manga-btn mt-3 !py-1.5 text-sm" onClick={() => (logged ? setCreating(true) : openAuth('signin'))}>
              <Plus size={16} /> {t('Criar clube')}
            </button>
          </EmptyState>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {all.data.map((c) => (
              <ClubCard key={c.id} c={c} />
            ))}
          </div>
        )}
      </section>
      {creating && <ClubForm onClose={() => setCreating(false)} />}
    </div>
  );
}

/** Criar ou editar clube */
export function ClubForm({ club, onClose, onSaved }: { club?: Club; onClose: () => void; onSaved?: () => void }) {
  const nav = useNavigate();
  const toast = useUI((s) => s.toast);
  const [name, setName] = useState(club?.name ?? '');
  const [slug, setSlug] = useState(club?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(!!club);
  const [description, setDescription] = useState(club?.description ?? '');
  const [emoji, setEmoji] = useState(club?.emoji ?? '栞');
  const [color, setColor] = useState(club?.color ?? CLUB_COLORS[0]);
  const [privacy, setPrivacy] = useState<'open' | 'approval'>(club?.privacy ?? 'open');
  const [media] = useState<ClubMedia | null>(club?.media ?? null);
  const [busy, setBusy] = useState(false);
  const finalSlug = slugTouched ? slugify(slug) : slugify(name);

  const save = async () => {
    setBusy(true);
    try {
      if (club) {
        await updateClub(club.id, { name, description, emoji, color, privacy, media });
        toast(t('Clube atualizado'));
        onSaved?.();
        onClose();
      } else {
        const s = await createClub({ name, slug: finalSlug, description, emoji, color, privacy, media });
        toast(t('Clube criado! Chame seus amigos.'));
        nav(`/clubes/${s}`);
      }
    } catch (e) {
      toast((e as Error).message, 'err');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className="panel pop-in max-h-[90dvh] w-full max-w-lg space-y-3 overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="section-title font-display text-xl">{club ? t('Editar clube') : t('Criar clube')}</h2>
          <button className="manga-btn ghost !p-1.5" onClick={onClose} aria-label={t('Fechar')}>
            <X size={16} />
          </button>
        </div>
        <div className="flex items-center gap-3">
          <ClubBadge club={{ emoji, color, media }} size={64} />
          <div className="min-w-0 flex-1 space-y-2">
            <input className="field text-sm" maxLength={50} placeholder={t('Nome do clube (ex.: Isekai Brasil)')} value={name} onChange={(e) => setName(e.target.value)} />
            {!club && (
              <label className="field flex items-center gap-1 !py-2 text-sm">
                <span className="text-muted">shiori.com.br/clubes/</span>
                <input
                  className="min-w-0 flex-1 bg-transparent font-bold outline-none"
                  maxLength={40}
                  value={slugTouched ? slug : finalSlug}
                  onChange={(e) => (setSlugTouched(true), setSlug(e.target.value))}
                  aria-label={t('Endereço do clube')}
                />
              </label>
            )}
          </div>
        </div>
        <textarea className="field min-h-24 text-sm" maxLength={500} placeholder={t('Sobre o que é o clube? Regras da casa?')} value={description} onChange={(e) => setDescription(e.target.value)} />
        <div>
          <div className="mb-1 text-xs font-black uppercase tracking-wider text-muted">{t('Ícone')}</div>
          <div className="flex flex-wrap gap-1.5">
            {CLUB_EMOJIS.map((e) => (
              <button key={e} className={`grid h-9 w-9 place-items-center rounded-lg border-2 text-lg ${emoji === e ? 'border-pink bg-panel-2' : 'border-line'}`} onClick={() => setEmoji(e)} aria-label={e}>
                {e}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1 text-xs font-black uppercase tracking-wider text-muted">{t('Cor')}</div>
          <div className="flex flex-wrap gap-1.5">
            {CLUB_COLORS.map((c) => (
              <button key={c} className={`h-8 w-8 rounded-full border-2 ${color === c ? 'border-ink ring-2 ring-pink' : 'border-black'}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={c} />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button className={`chip justify-center !text-sm ${privacy === 'open' ? 'on' : ''}`} onClick={() => setPrivacy('open')}>
            {t('Aberto: entra quem quiser')}
          </button>
          <button className={`chip justify-center !text-sm ${privacy === 'approval' ? 'on' : ''}`} onClick={() => setPrivacy('approval')}>
            <Lock size={13} /> {t('Com aprovação')}
          </button>
        </div>
        <button className="manga-btn w-full justify-center" disabled={busy || name.trim().length < 3 || finalSlug.length < 3} onClick={save}>
          {busy ? <Spinner className="h-4 w-4" /> : club ? t('Salvar') : t('Criar clube')}
        </button>
        {!club && <p className="text-center text-[11px] font-bold text-muted">{t('Você vira dono e pode chamar moderadores. Clubes que quebram as regras do Shiori são removidos.')}</p>}
      </div>
    </div>,
    document.body,
  );
}
