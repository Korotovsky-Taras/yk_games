import clsx from 'clsx';

type Props = {
  colors: string[];
  value: number;
  onChange: (index: number) => void;
};

// Карандаши внизу экрана; выбранный выдвигается вверх
export function Palette({ colors, value, onChange }: Props) {
  return (
    <div className="flex h-32 flex-row items-end justify-around space-x-3 overflow-hidden px-20">
      {colors.map((color, index) => (
        <button
          key={color}
          type="button"
          aria-label={`Колер ${index + 1}`}
          aria-pressed={value === index}
          className={clsx('relative cursor-pointer transition-all duration-150 hover:translate-y-0', {
            'translate-y-0': value === index,
            'translate-y-[20px]': value !== index,
          })}
          onClick={() => onChange(index)}
        >
          <div className={clsx('flex flex-col items-center', value === index ? 'opacity-100' : 'opacity-50')}>
            {/* Кончик карандаша */}
            <div className="relative z-10 mb-[-2px] h-4 w-12">
              <div className="absolute inset-0 overflow-hidden">
                <div className="h-12 w-12 rotate-45 transform" style={{ backgroundColor: color }} />
              </div>
              <div className="absolute inset-0 overflow-hidden bg-black opacity-10" />
            </div>
            <div className="h-20 w-12 shadow-sm" style={{ backgroundColor: color }} />
          </div>
        </button>
      ))}
    </div>
  );
}
