import type { ComponentType } from 'react';

// Описание игры для главного меню и роутера. Новая игра — папка в src/games/ и строка в registry.ts
export type GameDefinition = {
    /** Часть адреса: #/<id>. Внутри игра может завести свои маршруты (#/<id>/...) */
    id: string;
    title: string;
    icon: string;
    Screen: ComponentType;
};
