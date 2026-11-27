import clsx from 'clsx';
import type { Picture } from '../pictures';

type Props = {
  open: boolean;
  pictures: Picture[];
  onToggle: () => void;
  onSelect: (picture: Picture) => void;
};

// Выезжающая справа панель с картинками и кнопка-«гамбургер» для неё
export function PicturesPanel({ open, pictures, onToggle, onSelect }: Props) {
  return (
    <>
      {open && <div className="fixed inset-0 z-30" onClick={onToggle} />}

      <div
        className={clsx(
          'fixed inset-y-0 right-0 z-40 w-[500px] max-w-full overflow-auto bg-[#152938] py-12 shadow-lg transition-transform duration-300',
          open ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        {pictures.map((picture) => (
          <button key={picture.id} type="button" className="mx-auto mb-12 block w-4/5" onClick={() => onSelect(picture)}>
            <img src={picture.src} alt={`Малюнак ${picture.id}`} className="block w-full" />
          </button>
        ))}
      </div>

      <button
        type="button"
        aria-label="Выбраць малюнак"
        aria-expanded={open}
        onClick={onToggle}
        className="fixed top-5 right-5 z-50 flex h-[60px] w-[60px] flex-col items-center justify-center gap-[10px] rounded-xl bg-white/90"
      >
        {[0, 1, 2].map((line) => (
          <span key={line} className="block w-[40px] border-t-[3px] border-[#152937]" />
        ))}
      </button>
    </>
  );
}
