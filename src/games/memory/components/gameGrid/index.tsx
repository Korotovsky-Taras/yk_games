import clsx from 'clsx';
import { GridSetting } from '~/games/memory/logic/memoryConfig';
import { Card } from '~/games/memory/logic/memoryGame';
import { GridCard } from './GridCard';

type Props = {
  cards: Card[];
  onCardClick: (index: number) => void;
  gridSize: GridSetting;
};

export function GameGrid({ cards, onCardClick, gridSize }: Props) {
  return (
    <div
      className={clsx('my-6 grid gap-1 md:my-9', {
        'grid-cols-4': gridSize === '4x4',
        'grid-cols-6': gridSize === '6x6',
      })}
    >
      {cards.map((card, index) => (
        <GridCard key={card.id} card={card} size={gridSize === '4x4' ? 'large' : 'normal'} onClick={() => onCardClick(index)} />
      ))}
    </div>
  );
}
