import { PointerEvent } from 'react';

type Props = {
  value: number;
  min: number;
  max: number;
  color: string;
  onChange: (value: number) => void;
};

// Вертикальный ползунок толщины кисти: тянуть пальцем или мышью вверх-вниз
export function BrushSizeSlider({ value, min, max, color, onChange }: Props) {
  const update = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const share = Math.max(0, Math.min(1, 1 - (event.clientY - rect.top) / rect.height));
    onChange(Math.max(min, Math.min(max, Math.round(share * max))));
  };

  const percent = `${(value / max) * 100}%`;

  return (
    <div
      role="slider"
      aria-label="Таўшчыня пэндзля"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      className="relative h-full w-[60px] touch-none"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        update(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) update(event);
      }}
    >
      {Array.from({ length: max }, (_, i) => (
        <div
          key={i}
          className="absolute right-0 h-[3px] rounded-r bg-gray-300"
          style={{ bottom: `${((i + 1) / max) * 100}%`, width: `${i + 1}px` }}
        />
      ))}
      <div className="absolute right-0 bottom-0 w-full opacity-50" style={{ height: percent, backgroundColor: color }} />
      <div
        className="absolute right-0 h-[3px] rounded-r"
        style={{ bottom: percent, width: `${value}px`, backgroundColor: color, boxShadow: '0 0 3px rgba(0,0,0,0.5)' }}
      />
    </div>
  );
}
