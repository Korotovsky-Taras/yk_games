import { useEffect, useState } from 'react';

import { MemorySettings } from '~/games/memory/logic/memoryConfig';
import { GameMenuDialog, MultiPlayerGameOverDialog } from '~/games/memory/components/dialog';
import { PlayerList } from '~/games/memory/components/playerList';
import { useMemoryGame } from '~/games/memory/logic/useMemoryGame';
import { GameHeader } from './GameHeader';
import { GameGrid } from '~/games/memory/components/gameGrid';
import { Player } from '~/games/memory/logic/memoryGame';

type DialogState = {
  players: Player[];
};

type Props = {
  settings: MemorySettings;
  goToSettings: () => void;
};

export function MultiPlayerGame({ settings, goToSettings }: Props) {
  const [isGameOverDialogOpen, setIsGameOverDialogOpen] = useState(false);
  const [isMenuDialogOpen, setIsMenuDialogOpen] = useState(false);
  const { state, isLocked, startNewGame, revealCard } = useMemoryGame(settings);
  const [dialogState, setDialogState] = useState<DialogState>({
    players: state.players,
  });

  useEffect(() => {
    if (state.pairsLeft === 0) {
      setDialogState({ players: state.players });
      setIsGameOverDialogOpen(true);
    }
  }, [state.pairsLeft, state.players]);

  const onRestart = () => {
    setIsGameOverDialogOpen(false);
    setIsMenuDialogOpen(false);
    startNewGame();
  };

  return (
    <>
      <GameMenuDialog open={isMenuDialogOpen} onClose={() => setIsMenuDialogOpen(false)} onRestart={onRestart} onNewGame={goToSettings} />

      <MultiPlayerGameOverDialog open={isGameOverDialogOpen} onRestart={onRestart} onSetupNewGame={goToSettings} players={dialogState.players} />

      <GameHeader onRestart={onRestart} goToSettings={goToSettings} />

      <main className="mx-auto flex flex-1 flex-col justify-center sm:px-[2rem] lg:px-[0rem] max-w-[100%] w-[70vh]">
        <GameGrid cards={state.cards} gridSize={settings.grid} onCardClick={(index) => !isLocked && revealCard(index)} />
      </main>

      <footer>
        <PlayerList players={state.players} currentPlayer={state.currentPlayer} />
      </footer>
    </>
  );
}
