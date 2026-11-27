import { games } from '~/games/registry';
import { GameButton } from './GameButton';
import { UpdateButton } from './UpdateButton';
import { VersionLabel } from './VersionLabel';

export function MainMenu() {
  return (
    <div className="align-center flex min-h-screen w-full items-center justify-center gap-x-[2vw] bg-neutral-800 ">
      {games.map((game) => (
        <GameButton key={game.id} to={`/${game.id}`} title={game.title} icon={game.icon} />
      ))}
      <UpdateButton />
      <VersionLabel />
    </div>
  );
}
