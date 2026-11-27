import { render, screen, fireEvent } from '@testing-library/react';

import { GameMenuDialog } from '../GameMenuDialog';
import { mockIntersectionObserver } from '~/test/utils';

describe('GameMenuDialog', () => {
  beforeAll(() => mockIntersectionObserver());

  it('Should not show the dialog when closed', () => {
    render(<GameMenuDialog open={false} onClose={vi.fn()} onRestart={vi.fn()} onNewGame={vi.fn()} />);

    expect(screen.queryByText(/Пачаць нанова/)).not.toBeInTheDocument();
  });

  it('Should show the dialog when open', () => {
    render(<GameMenuDialog open onClose={vi.fn()} onRestart={vi.fn()} onNewGame={vi.fn()} />);

    expect(screen.queryByText(/Пачаць нанова/)).toBeInTheDocument();
  });

  it('Should handle the close dialog event', () => {
    const onClose = vi.fn();

    const { container } = render(<GameMenuDialog open onClose={onClose} onRestart={vi.fn()} onNewGame={vi.fn()} />);

    fireEvent.keyDown(container, {
      key: 'Escape',
      code: 'Escape',
      charCode: 27,
    });

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('Should handle button clicks correctly', () => {
    const onRestart = vi.fn();
    const onNewGame = vi.fn();
    const onClose = vi.fn();

    render(<GameMenuDialog open onClose={onClose} onRestart={onRestart} onNewGame={onNewGame} />);

    // «Пачаць нанова» перезапускает игру и сразу закрывает меню
    fireEvent.click(screen.getByText(/Пачаць нанова/));
    expect(onRestart).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByText(/Новая гульня/));
    expect(onNewGame).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByText(/Вярнуцца ў гульню/));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
