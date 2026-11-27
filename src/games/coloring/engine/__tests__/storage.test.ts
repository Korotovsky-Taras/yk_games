import { loadColoring, removeColoring, saveColoring } from '../storage';

describe('сохранение раскрасок', () => {
  beforeEach(() => localStorage.clear());

  it('у каждой картинки своя раскраска', () => {
    saveColoring('pic-01', 'data:image/png;base64,AAA');
    saveColoring('pic-02', 'data:image/png;base64,BBB');

    expect(loadColoring('pic-01')).toEqual({ type: 'png', dataUrl: 'data:image/png;base64,AAA' });
    expect(loadColoring('pic-02')).toEqual({ type: 'png', dataUrl: 'data:image/png;base64,BBB' });
    expect(loadColoring('pic-03')).toBeNull();
  });

  it('раскраска из старой версии игры подхватывается и после сохранения удаляется', () => {
    const legacyKey = 'coloringBook_./drawing/pic-01.jpg';
    localStorage.setItem(legacyKey, JSON.stringify({ coloredPixels: [['1,2', 'rgba(1, 2, 3)']] }));

    expect(loadColoring('pic-01')).toEqual({ type: 'legacy', pixels: [['1,2', 'rgba(1, 2, 3)']] });

    saveColoring('pic-01', 'data:image/png;base64,AAA');
    expect(localStorage.getItem(legacyKey)).toBeNull();
    expect(loadColoring('pic-01')?.type).toBe('png');
  });

  it('очистка удаляет оба формата', () => {
    saveColoring('pic-01', 'data:image/png;base64,AAA');
    localStorage.setItem('coloringBook_./drawing/pic-01.jpg', '{}');

    removeColoring('pic-01');

    expect(loadColoring('pic-01')).toBeNull();
    expect(localStorage.length).toBe(0);
  });

  it('переполненное хранилище не роняет игру', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError');
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => saveColoring('pic-01', 'data:...')).not.toThrow();

    setItem.mockRestore();
    error.mockRestore();
  });
});
