import { fireEvent, render, screen } from '@testing-library/react';
import { mockIntersectionObserver } from '~/test/utils';
import { ExitButton } from '../ExitButton';

describe('кнопка выхода', () => {
  beforeAll(() => mockIntersectionObserver());
  afterEach(() => {
    delete window.desktop;
  });

  const mockDesktop = (withQuit = true) => {
    window.desktop = {
      update: vi.fn(async () => ({ updated: false })),
      version: vi.fn(async () => 1),
      ...(withQuit ? { quit: vi.fn(async () => {}) } : {}),
    };
    return window.desktop;
  };

  it('в браузере кнопки нет', () => {
    render(<ExitButton />);
    expect(screen.queryByLabelText('Закрыць гульні')).not.toBeInTheDocument();
  });

  it('в старой обёртке без quit кнопки нет', () => {
    mockDesktop(false);
    render(<ExitButton />);
    expect(screen.queryByLabelText('Закрыць гульні')).not.toBeInTheDocument();
  });

  it('закрывает приложение только после подтверждения', () => {
    const desktop = mockDesktop();
    render(<ExitButton />);

    fireEvent.click(screen.getByLabelText('Закрыць гульні'));
    expect(desktop.quit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Закрыць'));
    expect(desktop.quit).toHaveBeenCalledOnce();
  });

  it('«Застацца» — игра остаётся открытой', () => {
    const desktop = mockDesktop();
    render(<ExitButton />);

    fireEvent.click(screen.getByLabelText('Закрыць гульні'));
    fireEvent.click(screen.getByText('Застацца'));

    expect(desktop.quit).not.toHaveBeenCalled();
  });
});
