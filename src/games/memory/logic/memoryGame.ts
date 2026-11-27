import { MemorySettings } from '~/games/memory/logic/memoryConfig';

// Картинки карточек — все файлы из cards/: добавили файл, и он появился в игре
const cardImages = import.meta.glob<string>('../cards/*.png', { eager: true, import: 'default' });

export const CardIcons: Record<string, string> = Object.fromEntries(
  Object.keys(cardImages)
    .sort()
    .map((path, index) => [String(index), cardImages[path]]),
);

export type Card = {
  id: string;
  value: string;
  state: 'hidden' | 'revealed' | 'visible';
  iconUrl: string;
  color?: string;
};

export type Player = {
  name: string;
  points: number;
  color: string;
};

export type GameState = {
  players: Player[];
  currentPlayer: number;
  cards: Card[];
  pairsLeft: number;
  revealed: number[];
  moves: number;
};

export function createGame(settings: MemorySettings): GameState {
  const pairCount = getPairCount(settings);

  return {
    players: getPlayers(settings),
    currentPlayer: 0,
    cards: randomizeCards(getCards(pairCount)),
    pairsLeft: pairCount,
    revealed: [],
    moves: 0,
  };
}

export function getPairCount(settings: MemorySettings) {
  switch (settings.grid) {
    case '4x4':
      return (4 * 4) / 2;
    case '6x6':
      return (6 * 6) / 2;
  }
}

export function getPlayerColor(index: number): string {
  return ['text-green-500', 'text-blue-500', 'text-purple-500', 'text-red-500'][index] || 'text-blue-500';
}

export function getPlayers(settings: MemorySettings) {
  const players: Player[] = [];
  const playerCount = parseInt(settings.players);

  for (let i = 1; i <= playerCount; i++) {
    players.push({ name: String(i), points: 0, color: getPlayerColor(i - 1) });
  }

  return players;
}

function getRandomIconKeys(count: number): string[] {
  const allKeys = Object.keys(CardIcons);
  const shuffled = [...allKeys].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

export function getCards(pairs: number): Card[] {
  const cards: Card[] = [];
  const randomIconKeys = getRandomIconKeys(pairs);

  for (const iconKey of randomIconKeys) {
    const iconUrl = CardIcons[iconKey];
    cards.push(
        { id: `${iconKey}-1`, value: iconKey, state: 'hidden', iconUrl },
        { id: `${iconKey}-2`, value: iconKey, state: 'hidden', iconUrl }
    );
  }
  return cards;
}

export function randomizeCards(cards: Card[]) {
  const copy = [...cards];

  const randomized: Card[] = [];

  let i = copy.length;
  while (i > 0) {
    const rIndex = Math.floor(Math.random() * i);
    randomized.push(copy[rIndex]);
    copy.splice(rIndex, 1);
    i--;
  }

  return randomized;
}
