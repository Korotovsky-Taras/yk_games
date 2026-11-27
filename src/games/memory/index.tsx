import { Route, Routes } from 'react-router-dom';
import { SettingsScreen } from './screens/SettingsScreen';
import { GameScreen } from './screens/game';

// #/memory — настройки, #/memory/game — сама игра (настройки передаются через state навигации)
export default function MemoryGame() {
  return (
    <Routes>
      <Route index element={<SettingsScreen />} />
      <Route path="game" element={<GameScreen />} />
    </Routes>
  );
}
