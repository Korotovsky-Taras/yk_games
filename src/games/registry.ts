import { lazy } from 'react';
import type { GameDefinition } from './types';
import memoryIcon from './memory/icon.png';
import puzzleIcon from './puzzle/icon.png';
import coloringIcon from './coloring/icon.png';

// Игры загружаются лениво: главное меню не тянет код всех игр сразу
export const games: GameDefinition[] = [
    { id: 'memory', title: 'Запамінанні', icon: memoryIcon, Screen: lazy(() => import('./memory')) },
    { id: 'puzzle', title: 'Пазлы', icon: puzzleIcon, Screen: lazy(() => import('./puzzle')) },
    { id: 'drawing', title: 'Размалёўка', icon: coloringIcon, Screen: lazy(() => import('./coloring')) },
];
