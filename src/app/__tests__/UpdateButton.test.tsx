import { act, fireEvent, render, screen } from '@testing-library/react';
import { UpdateButton } from '../UpdateButton';

describe('кнопка «Абнавіць дадатак»', () => {
  afterEach(() => {
    delete window.desktop;
    vi.useRealTimers();
  });

  const mockDesktop = (update: () => Promise<{ updated: boolean }>) => {
    window.desktop = { update: vi.fn(update), version: vi.fn(async () => 1) };
    return window.desktop;
  };

  it('в браузере кнопки нет', () => {
    render(<UpdateButton />);
    expect(screen.queryByText('Абнавіць дадатак')).not.toBeInTheDocument();
  });

  it('без интернета кнопки нет', () => {
    mockDesktop(async () => ({ updated: false }));
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValueOnce(false);
    render(<UpdateButton />);
    expect(screen.queryByText('Абнавіць дадатак')).not.toBeInTheDocument();
  });

  it('просит десктоп-обёртку обновиться', async () => {
    const desktop = mockDesktop(async () => ({ updated: true }));
    render(<UpdateButton />);

    await act(async () => fireEvent.click(screen.getByText('Абнавіць дадатак')));

    expect(desktop.update).toHaveBeenCalledOnce();
  });

  it('нет новой версии — «Апошняя версія», потом кнопка снова активна', async () => {
    vi.useFakeTimers();
    mockDesktop(async () => ({ updated: false }));
    render(<UpdateButton />);

    await act(async () => fireEvent.click(screen.getByText('Абнавіць дадатак')));
    expect(screen.getByText('Апошняя версія')).toBeDisabled();

    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByText('Абнавіць дадатак')).toBeEnabled();
  });

  it('ошибка обновления показывается', async () => {
    mockDesktop(async () => {
      throw new Error('bundle.json: HTTP 404');
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<UpdateButton />);

    await act(async () => fireEvent.click(screen.getByText('Абнавіць дадатак')));

    expect(screen.getByText('Памылка абнаўлення')).toBeInTheDocument();
  });
});
