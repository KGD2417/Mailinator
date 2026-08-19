import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ChipOption = { id: string; label: string; hint?: ReactNode };

/**
 * Multi-select as clickable chips. Replaces <select multiple>, which requires
 * ⌘-clicking that nobody discovers.
 */
export function ChipSelect({
  options,
  value,
  onChange,
  empty = 'Nothing to choose yet.',
  className,
}: {
  options: ChipOption[];
  value: string[];
  onChange: (next: string[]) => void;
  empty?: string;
  className?: string;
}) {
  if (!options.length) {
    return <p className="rounded-lg border border-dashed border-line px-3 py-2.5 text-[12px] text-muted">{empty}</p>;
  }

  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);

  return (
    <div className={cn('flex flex-wrap gap-1.5', className)}>
      {options.map((o) => {
        const on = value.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(o.id)}
            className={cn(
              'focus-ring inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-medium transition',
              on
                ? 'border-brand bg-brand text-white shadow-sm'
                : 'border-line bg-surface text-ink hover:border-ink/25 hover:bg-canvas',
            )}
          >
            {on && <Check className="size-3" />}
            {o.label}
            {o.hint !== undefined && (
              <span className={cn('tabular-nums', on ? 'text-white/70' : 'text-muted')}>{o.hint}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
