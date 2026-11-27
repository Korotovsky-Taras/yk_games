import clsx from 'clsx';
import { PointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '~/shared/ui/Button';
import { HomeButton } from '~/shared/ui/HomeButton';
import { BrushSizeSlider } from './components/BrushSizeSlider';
import { Palette } from './components/Palette';
import { ColoringCanvas } from './engine/ColoringCanvas';
import { loadColoring, removeColoring, saveColoring } from './engine/storage';
import { COLORS, MAX_BRUSH_SIZE, MIN_BRUSH_SIZE } from './palette';
import { pictures } from './pictures';

const SAVE_DELAY = 500;

// Курсор-кружок размером с кисть (для мыши)
function brushCursor(color: string, size: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'pointer';

  ctx.beginPath();
  ctx.arc(size, size, size / 2, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.stroke();
  return `url(${canvas.toDataURL()}) ${size} ${size}, pointer`;
}

// Картинка вписывается в контейнер с сохранением пропорций
function fitSize(natural: { width: number; height: number }, box: { width: number; height: number }) {
  const scale = Math.min(box.width / natural.width, box.height / natural.height);
  return { width: natural.width * scale, height: natural.height * scale };
}

export function ColoringScreen() {
  const [picture, setPicture] = useState(pictures[0]);
  const [colorIndex, setColorIndex] = useState(1);
  const [brushSize, setBrushSize] = useState(MAX_BRUSH_SIZE / 2);
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });

  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const colorsRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<ColoringCanvas | null>(null);
  const activePointer = useRef<number | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const color = COLORS[colorIndex];
  const cursor = useMemo(() => brushCursor(color, brushSize), [color, brushSize]);
  const display = natural && box.width > 0 ? fitSize(natural, box) : null;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(([entry]) => {
      setBox({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Сохраняет отложенный мазок сразу (при уходе с экрана или смене картинки)
  const flushSave = useRef(() => {});
  flushSave.current = () => {
    if (saveTimer.current && engineRef.current) {
      clearTimeout(saveTimer.current);
      saveColoring(picture.id, engineRef.current.toDataURL());
    }
    saveTimer.current = undefined;
  };

  useEffect(() => () => flushSave.current(), []);

  const handleImageLoad = async () => {
    const image = imageRef.current;
    if (!image || !colorsRef.current || !drawingRef.current) return;

    const engine = new ColoringCanvas(colorsRef.current, drawingRef.current);
    engine.setImage(image);
    engineRef.current = engine;
    setNatural({ width: image.naturalWidth, height: image.naturalHeight });

    const saved = loadColoring(picture.id);
    if (saved?.type === 'png') {
      await engine.restore(saved.dataUrl);
    } else if (saved?.type === 'legacy') {
      engine.restoreLegacy(saved.pixels);
      saveColoring(picture.id, engine.toDataURL());
    }
  };

  // Координаты указателя → пиксели картинки
  const toImagePoint = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = event.currentTarget.width / rect.width;
    return { x: (event.clientX - rect.left) * scale, y: (event.clientY - rect.top) * scale };
  };

  const brushInImagePixels = () => (natural && display ? (brushSize * natural.width) / display.width : brushSize);

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    // Рисуем одним пальцем; остальные касания игнорируем
    if (activePointer.current !== null || !engineRef.current || event.button > 0) return;
    activePointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    engineRef.current.beginStroke(toImagePoint(event), color, brushInImagePixels());
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerId !== activePointer.current) return;
    engineRef.current?.extendStroke(toImagePoint(event));
  };

  const handlePointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerId !== activePointer.current) return;
    activePointer.current = null;

    const engine = engineRef.current;
    if (engine?.endStroke()) {
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        saveTimer.current = undefined;
        saveColoring(picture.id, engine.toDataURL());
      }, SAVE_DELAY);
    }
  };

  const handleClear = () => {
    clearTimeout(saveTimer.current);
    saveTimer.current = undefined;
    engineRef.current?.clear();
    removeColoring(picture.id);
  };

  const selectPicture = (next: (typeof pictures)[number]) => {
    if (next.id === picture.id) return;
    flushSave.current();
    engineRef.current = null;
    setNatural(null);
    setPicture(next);
  };

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-neutral-800 pt-8">
      <HomeButton />

      <div className="mb-2 flex flex-wrap justify-center px-40">
        {pictures.map((item) => (
          <img
            key={item.id}
            src={item.src}
            className={clsx(
              'm-1 box-border h-16 w-16 cursor-pointer border-2 object-cover',
              item.id === picture.id ? 'border-green-500' : 'border-gray-300',
            )}
            onClick={() => selectPicture(item)}
            alt={`Малюнак ${item.id}`}
          />
        ))}
      </div>

      <div ref={containerRef} className="relative mr-[100px] ml-4 flex flex-1 items-center justify-center overflow-hidden">
        <div className="relative" style={display ? { width: display.width, height: display.height } : { visibility: 'hidden' }}>
          <img
            key={picture.id}
            ref={imageRef}
            src={picture.src}
            onLoad={handleImageLoad}
            className="block h-full w-full select-none"
            alt="Малюнак для размалёўкі"
            draggable={false}
          />
          <canvas ref={colorsRef} className="pointer-events-none absolute top-0 left-0 h-full w-full" />
          <canvas
            ref={drawingRef}
            className="absolute top-0 left-0 h-full w-full touch-none"
            style={{ cursor }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          />
        </div>
      </div>

      <Button size="small" className="fixed top-10 right-10" onClick={handleClear}>
        Ачысціць
      </Button>

      <div className="fixed top-1/2 right-10 z-50 h-1/2 -translate-y-1/2">
        <BrushSizeSlider value={brushSize} min={MIN_BRUSH_SIZE} max={MAX_BRUSH_SIZE} color={color} onChange={setBrushSize} />
      </div>

      <Palette colors={COLORS} value={colorIndex} onChange={setColorIndex} />
    </div>
  );
}
