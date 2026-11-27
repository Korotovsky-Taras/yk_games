import { useState } from 'react';
import { AppDialog } from '~/shared/ui/AppDialog';
import { Button } from '~/shared/ui/Button';

// Выход из приложения Windows: окно полноэкранное и без рамки, а на планшете нет клавиатуры.
// Подтверждение — чтобы ребёнок не закрыл игру случайным касанием.
export function ExitButton() {
  const [confirming, setConfirming] = useState(false);
  const quit = window.desktop?.quit;

  if (!quit) return null;

  return (
    <>
      <button
        type="button"
        aria-label="Закрыць гульні"
        onClick={() => setConfirming(true)}
        className="fixed top-6 right-6 flex h-[56px] w-[56px] items-center justify-center rounded-full bg-white/10 text-white/60 hover:bg-white/20"
      >
        <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>

      <AppDialog open={confirming} onClose={() => setConfirming(false)}>
        <h2 className="text-center text-2xl font-bold text-neutral-800 sm:text-[2.5rem]">Закрыць гульні?</h2>
        <div className="mt-10 grid grid-cols-2 gap-[0.85rem]">
          <Button onClick={() => quit()}>Закрыць</Button>
          <Button appearance="secondary" onClick={() => setConfirming(false)}>
            Застацца
          </Button>
        </div>
      </AppDialog>
    </>
  );
}
