// Сохранённые раскраски: PNG закрашенного слоя в localStorage, отдельно для каждой картинки

const key = (pictureId: string) => `coloring:${pictureId}`;

// Старый формат (до переделки): JSON со списком всех закрашенных пикселей под ключом с путём картинки
const legacyKey = (pictureId: string) => `coloringBook_./drawing/${pictureId}.jpg`;

export type LegacyPixels = [pixel: string, color: string][];

export type SavedColoring = { type: 'png'; dataUrl: string } | { type: 'legacy'; pixels: LegacyPixels };

export function loadColoring(pictureId: string): SavedColoring | null {
  try {
    const dataUrl = localStorage.getItem(key(pictureId));
    if (dataUrl) return { type: 'png', dataUrl };

    const legacy = localStorage.getItem(legacyKey(pictureId));
    if (legacy) {
      const pixels = JSON.parse(legacy).coloredPixels;
      if (Array.isArray(pixels)) return { type: 'legacy', pixels };
    }
  } catch (error) {
    console.error('Не удалось прочитать раскраску:', error);
  }
  return null;
}

export function saveColoring(pictureId: string, dataUrl: string): void {
  try {
    localStorage.setItem(key(pictureId), dataUrl);
    localStorage.removeItem(legacyKey(pictureId));
  } catch (error) {
    console.error('Не удалось сохранить раскраску:', error);
  }
}

export function removeColoring(pictureId: string): void {
  try {
    localStorage.removeItem(key(pictureId));
    localStorage.removeItem(legacyKey(pictureId));
  } catch (error) {
    console.error('Не удалось удалить раскраску:', error);
  }
}
