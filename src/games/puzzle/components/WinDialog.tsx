import { AppDialog } from '~/shared/ui/AppDialog';
import { Button } from '~/shared/ui/Button';
import { formatTime } from '~/shared/time';

type Props = {
  open: boolean;
  seconds: number;
  onChoosePicture: () => void;
  onClose: () => void;
};

export function WinDialog({ open, seconds, onChoosePicture, onClose }: Props) {
  return (
    <AppDialog open={open} onClose={onClose}>
      <h1 className="text-center text-[3rem] font-bold text-neutral-800">Віншуем!</h1>
      <h2 className="mt-6 text-center text-2xl text-neutral-800">
        Вы сабралі пазл за: <span className="timer font-bold">{formatTime(seconds)}</span>
      </h2>
      <p className="mt-10 text-center text-neutral-700">Жадаеце пагуляць яшчэ?</p>
      <div className="mt-10 grid grid-cols-2 gap-[0.85rem]">
        <Button onClick={onChoosePicture}>Выбіраць гульню</Button>
        <Button appearance="secondary" onClick={onClose}>
          Закрыць
        </Button>
      </div>
    </AppDialog>
  );
}
