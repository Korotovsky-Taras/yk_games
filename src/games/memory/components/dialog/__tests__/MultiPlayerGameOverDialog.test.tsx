import { render, screen, within } from '@testing-library/react';

import * as dialog from '../GameOverDialog';
import { MultiPlayerGameOverDialog } from '../MultiPlayerGameOverDialog';
import { mockIntersectionObserver } from '~/test/utils';
import { getPlayerColor } from '~/games/memory/logic/memoryGame';

const gameOverDialogSpy = vi.spyOn(dialog, 'GameOverDialog');

describe('MultiPlayerGameOverDialog', () => {
  beforeAll(() => mockIntersectionObserver());

  it('Should not show the dialog when closed', () => {
    render(
      <MultiPlayerGameOverDialog
        open={false}
        onRestart={vi.fn()}
        onSetupNewGame={vi.fn()}
        players={[
          { name: '1', points: 1, color: getPlayerColor(1) },
          { name: '2', points: 2, color: getPlayerColor(2) },
        ]}
      />,
    );

    expect(screen.queryByText(/Гулец 2/)).not.toBeInTheDocument();
  });

  it('Should show a single winner', () => {
    render(
      <MultiPlayerGameOverDialog
        open
        onRestart={vi.fn()}
        onSetupNewGame={vi.fn()}
        players={[
          { name: '1', points: 1, color: getPlayerColor(1) },
          { name: '2', points: 2, color: getPlayerColor(2) },
        ]}
      />,
    );

    expect(screen.queryByText(/Перамога гульца 2!/)).toBeInTheDocument();

    const playerResults = screen.getAllByRole('listitem');
    expect(playerResults.length).toBe(2);

    within(playerResults[0]).getByText(/Гулец 2 \(Пераможца!\)/);
    within(playerResults[0]).getByText(/2 бала/);

    within(playerResults[1]).getByText(/Гулец 1/);
    within(playerResults[1]).getByText(/1 бал/);
  });

  it('Should show multiple winners', () => {
    render(
      <MultiPlayerGameOverDialog
        open
        onRestart={vi.fn()}
        onSetupNewGame={vi.fn()}
        players={[
          { name: '1', points: 4, color: getPlayerColor(1) },
          { name: '2', points: 0, color: getPlayerColor(2) },
          { name: '3', points: 1, color: getPlayerColor(3) },
          { name: '4', points: 4, color: getPlayerColor(4) },
        ]}
      />,
    );

    expect(screen.queryByText(/Нічыя!/)).toBeInTheDocument();

    const playerResults = screen.getAllByRole('listitem');
    expect(playerResults.length).toBe(4);

    within(playerResults[0]).getByText(/Гулец 1 \(Пераможца!\)/);
    within(playerResults[0]).getByText(/4 бала/);

    within(playerResults[1]).getByText(/Гулец 4 \(Пераможца!\)/);
    within(playerResults[1]).getByText(/4 бала/);

    within(playerResults[2]).getByText(/Гулец 3/);
    within(playerResults[2]).getByText(/1 бал/);

    within(playerResults[3]).getByText(/Гулец 2/);
    within(playerResults[3]).getByText(/0 балаў/);
  });

  it('Should repass the event handlers to the GameOverDialog component', () => {
    gameOverDialogSpy.mockClear();

    const onRestart = vi.fn();
    const onSetupNewGame = vi.fn();

    render(
      <MultiPlayerGameOverDialog
        open
        onRestart={onRestart}
        onSetupNewGame={onSetupNewGame}
        players={[
          { name: '1', points: 4, color: getPlayerColor(1) },
          { name: '2', points: 0, color: getPlayerColor(2) },
          { name: '3', points: 1, color: getPlayerColor(3) },
          { name: '4', points: 4, color: getPlayerColor(4) },
        ]}
      />,
    );

    expect(gameOverDialogSpy).toHaveBeenCalled();
    const gameOverDialogProps = gameOverDialogSpy.mock.lastCall?.[0];
    expect(gameOverDialogProps?.onRestart).toEqual(onRestart);
    expect(gameOverDialogProps?.onSetupNewGame).toEqual(onSetupNewGame);
  });
});
