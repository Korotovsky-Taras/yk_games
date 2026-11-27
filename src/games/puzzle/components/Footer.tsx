import { Button } from '~/shared/ui/Button';
import { formatTime } from '~/shared/time';
import type { Difficulty } from '../engine/layout';

type Props = {
  difficulties: Difficulty[];
  pieces: number;
  hint: boolean;
  playing: boolean;
  seconds: number;
  onPiecesChange: (pieces: number) => void;
  onHintChange: (hint: boolean) => void;
  onStart: () => void;
};

export function Footer({ difficulties, pieces, hint, playing, seconds, onPiecesChange, onHintChange, onStart }: Props) {
  return (
    <div className="flex h-[120px] shrink-0 items-center justify-center bg-white">
      <div className="flex h-[70px] items-center gap-8 rounded-[20px] bg-white px-[30px] text-[20px] text-[#6293b7] shadow-[rgba(0,0,0,0.25)_0_25px_50px_-12px]">
        {playing && <b className="timer min-w-[90px] text-[32px] text-neutral-700">{formatTime(seconds)}</b>}

        <label className="flex items-center gap-2 select-none">
          <span>Складанасць:</span>
          <select
            aria-label="Складанасць"
            value={pieces}
            onChange={(event) => onPiecesChange(Number(event.target.value))}
            className="rounded-lg border-none bg-transparent font-bold text-primary-400 focus:ring-primary-400"
          >
            {difficulties.map((difficulty) => (
              <option key={difficulty.pieces} value={difficulty.pieces}>
                {difficulty.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 select-none">
          <input
            type="checkbox"
            checked={hint}
            onChange={(event) => onHintChange(event.target.checked)}
            className="h-[18px] w-[18px] rounded-sm text-primary-400 focus:ring-primary-400"
          />
          <span>Падказка</span>
        </label>

        {!playing && (
          <Button size="small" onClick={onStart}>
            Пачаць гульню
          </Button>
        )}
      </div>
    </div>
  );
}
