import { useEffect, useState } from 'react';

// Версия игры и время сборки открытого сейчас бандла (из bundle.json) — чтобы видеть, обновилась ли игра.
// В режиме разработки bundle.json нет — показывается только версия.

function formatBuild(version: number) {
  const date = new Date(version);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function VersionLabel() {
  const [build, setBuild] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('./bundle.json', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((manifest) => {
        if (!cancelled && typeof manifest?.version === 'number') setBuild(manifest.version);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div data-testid="version" className="pointer-events-none fixed right-4 bottom-4 text-sm text-white/40">
      v.{__APP_VERSION__}
      {build !== null && ` · ${formatBuild(build)}`}
    </div>
  );
}
