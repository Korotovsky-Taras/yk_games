import { useEffect, useMemo, useRef, useState } from 'react';
import { HomeButton } from '~/shared/ui/HomeButton';
import { useTimer } from '~/shared/hooks/useTimer';
import { Footer } from './components/Footer';
import { PicturesPanel } from './components/PicturesPanel';
import { WinDialog } from './components/WinDialog';
import { DIFFICULTIES, difficultiesFor } from './engine/layout';
import { PuzzleEngine } from './engine/PuzzleEngine';
import { pictures } from './pictures';
import clickSound from './click.mp3';

const SOUND_CHANNELS = 4;

// Щелчок при склейке; несколько каналов, чтобы звуки могли накладываться
function useClickSound() {
  const channels = useRef<HTMLAudioElement[]>([]);
  const next = useRef(0);

  return () => {
    if (channels.current.length === 0) {
      channels.current = Array.from({ length: SOUND_CHANNELS }, () => new Audio(clickSound));
    }
    const audio = channels.current[next.current];
    next.current = (next.current + 1) % SOUND_CHANNELS;
    audio.currentTime = 0;
    audio.play().catch(() => {});
  };
}

export function PuzzleScreen() {
  const [picture, setPicture] = useState(pictures[0]);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [pieces, setPieces] = useState<number>(DIFFICULTIES[0].pieces);
  const [hint, setHint] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [winOpen, setWinOpen] = useState(false);
  const { timerSeconds, resetTimer, clearTimer, setIsTimerRunning } = useTimer(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<PuzzleEngine | null>(null);
  const playClick = useClickSound();

  // Колбэки движка читают актуальное состояние через ref
  const handlers = useRef({ onConnect: () => {}, onComplete: () => {}, onStartRequest: () => {} });
  handlers.current = {
    onStartRequest: () => start(),
    onConnect: playClick,
    onComplete: () => {
      setIsTimerRunning(false);
      setPlaying(false);
      setWinOpen(true);
    },
  };

  const difficulties = useMemo(
    () => (image ? difficultiesFor(image.naturalWidth, image.naturalHeight) : [...DIFFICULTIES]),
    [image],
  );
  // Для картинки с другими пропорциями выбранного уровня может не быть — берём ближайший меньший
  const effectivePieces = difficulties.filter((difficulty) => difficulty.pieces <= pieces).at(-1)?.pieces ?? difficulties[0].pieces;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const engine = new PuzzleEngine(canvas, {
      onConnect: () => handlers.current.onConnect(),
      onComplete: () => handlers.current.onComplete(),
      onStartRequest: () => handlers.current.onStartRequest(),
    });
    engineRef.current = engine;

    const observer = new ResizeObserver(() => engine.resize());
    observer.observe(canvas);

    return () => {
      observer.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const next = new Image();
    next.onload = () => !cancelled && setImage(next);
    next.src = picture.src;
    return () => {
      cancelled = true;
    };
  }, [picture.src]);

  // Новая картинка или сложность — раскладываем заново, игра ждёт кнопки «Пачаць гульню»
  useEffect(() => {
    if (!image) return;
    engineRef.current?.setup(image, effectivePieces);
    setPlaying(false);
    clearTimer();
  }, [image, effectivePieces]);

  useEffect(() => {
    engineRef.current?.setHint(hint);
  }, [hint]);

  const start = () => {
    engineRef.current?.start();
    setPlaying(true);
    setWinOpen(false);
    resetTimer();
  };

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-white">
      <HomeButton />

      <canvas ref={canvasRef} className="block min-h-0 w-full flex-1 touch-none" />

      <Footer
        difficulties={difficulties}
        pieces={effectivePieces}
        hint={hint}
        playing={playing}
        seconds={timerSeconds}
        onPiecesChange={setPieces}
        onHintChange={setHint}
        onStart={start}
      />

      <PicturesPanel
        open={panelOpen}
        pictures={pictures}
        onToggle={() => setPanelOpen((open) => !open)}
        onSelect={(next) => {
          setPicture(next);
          setPanelOpen(false);
        }}
      />

      <WinDialog
        open={winOpen}
        seconds={timerSeconds}
        onChoosePicture={() => {
          setWinOpen(false);
          setPanelOpen(true);
        }}
        onClose={() => setWinOpen(false)}
      />
    </div>
  );
}
