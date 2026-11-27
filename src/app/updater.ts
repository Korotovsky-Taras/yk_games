// Обновление игры по кнопке «Абнавіць дадатак» — есть только в десктоп-приложении (desktop/updater.cjs)

export type UpdateResult = { updated: boolean };

export const canUpdate = () => Boolean(window.desktop);

export function updateApp(): Promise<UpdateResult> {
  if (!window.desktop) {
    return Promise.reject(new Error('Обновление доступно только в десктоп-приложении'));
  }
  return window.desktop.update();
}
