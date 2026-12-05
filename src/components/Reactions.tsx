import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { SmilePlus } from 'lucide-react';
import { t } from '../lib/i18n';
import { MENTION_RE, REACTIONS, type Reaction } from '../sync/chat';
import { useOutsideClose } from './ui';

/** Chips com as reações de uma mensagem (clique liga/desliga a sua) */
export function ReactionChips({ counts, me, onToggle, names }: { counts?: Partial<Record<Reaction, string[]>>; me?: string; onToggle: (e: Reaction, on: boolean) => void; names?: (ids: string[]) => string }) {
  const list = REACTIONS.filter((e) => counts?.[e]?.length);
  if (!list.length) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {list.map((e) => {
        const users = counts![e]!;
        const mine = !!me && users.includes(me);
        return (
          <button
            key={e}
            className={`flex items-center gap-1 rounded-full border-2 px-1.5 py-0.5 text-xs font-black transition ${mine ? 'border-pink bg-pink/20' : 'border-line bg-panel hover:border-pink'}`}
            title={names ? names(users) : undefined}
            aria-label={t('{0} reações {1}', users.length, e)}
            aria-pressed={mine}
            onClick={() => me && onToggle(e, !mine)}
          >
            <span>{e}</span>
            <span>{users.length}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Botão de carinha que abre os 8 emojis */
export function ReactionPicker({ onPick, className = '' }: { onPick: (e: Reaction) => void; className?: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useOutsideClose(box, open, () => setOpen(false));
  return (
    <div className={`relative ${className}`} ref={box}>
      <button className="rounded-md p-1.5 text-muted hover:bg-panel-2 hover:text-ink" aria-label={t('Reagir')} title={t('Reagir')} onClick={() => setOpen((v) => !v)}>
        <SmilePlus size={14} />
      </button>
      {open && (
        <div className="pop-in absolute bottom-full right-0 z-30 mb-1 flex gap-0.5 rounded-full border-2 border-black bg-panel p-1 shadow-[3px_3px_0_#000]">
          {REACTIONS.map((e) => (
            <button
              key={e}
              className="grid h-8 w-8 place-items-center rounded-full text-lg transition hover:scale-125 hover:bg-panel-2"
              aria-label={e}
              onClick={() => {
                onPick(e);
                setOpen(false);
              }}
            >
              {e}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const LINK_RE = /(https?:\/\/[^\s<]+)/;

/** Texto com @menções (link pro perfil) e links clicáveis */
export function RichText({ text, me }: { text: string; me?: string | null }) {
  const parts = text.split(new RegExp(`${MENTION_RE.source}|${LINK_RE.source}`, 'g')).filter((x) => x !== undefined && x !== '');
  return (
    <>
      {parts.map((p, i) => {
        if (/^@[A-Za-z0-9_]{3,20}$/.test(p)) {
          const self = !!me && p.slice(1).toLowerCase() === me.toLowerCase();
          return (
            <Link key={i} to={`/u/${p.slice(1).toLowerCase()}`} className={`rounded px-0.5 font-black ${self ? 'bg-yellow/30 text-yellow' : 'text-pink hover:underline'}`}>
              {p}
            </Link>
          );
        }
        if (/^https?:\/\//.test(p))
          return (
            <a key={i} href={p} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all underline">
              {p}
            </a>
          );
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}

/** Sugestões de @apelido enquanto digita */
export function mentionQuery(text: string, caret: number) {
  const before = text.slice(0, caret);
  const m = /(^|\s)@([A-Za-z0-9_]{0,20})$/.exec(before);
  return m ? { q: m[2].toLowerCase(), start: caret - m[2].length - 1 } : null;
}
