import { Suspense, useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { games } from '~/games/registry';
import { MainMenu } from './MainMenu';

export function App() {
    // Долгое удержание пальца в Windows открывает контекстное меню — в игре оно не нужно
    useEffect(() => {
        const prevent = (event: Event) => event.preventDefault();
        document.addEventListener('contextmenu', prevent);
        return () => document.removeEventListener('contextmenu', prevent);
    }, []);

    return (
        <HashRouter>
            <Suspense fallback={<div className="min-h-screen bg-neutral-800" />}>
                <Routes>
                    <Route path="/" element={<MainMenu />} />
                    {games.map(({ id, Screen }) => (
                        <Route key={id} path={`/${id}/*`} element={<Screen />} />
                    ))}
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </Suspense>
        </HashRouter>
    );
}
