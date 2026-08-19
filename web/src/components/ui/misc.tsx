import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const Skeleton = ({ className }: { className?: string }) => (
  <div className={cn('animate-pulse rounded-md bg-ink/[0.07]', className)} />
);

export const TableSkeleton = ({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) => (
  <div className="divide-y divide-line/70">
    {Array.from({ length: rows }).map((_, r) => (
      <div key={r} className="flex gap-4 px-4 py-3">
        {Array.from({ length: cols }).map((_, c) => (
          <Skeleton key={c} className={cn('h-4', c === 0 ? 'w-48' : 'w-24')} />
        ))}
      </div>
    ))}
  </div>
);

export const EmptyState = ({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) => (
  <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
    {icon && (
      <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-ink/[0.04] text-muted [&_svg]:size-5">
        {icon}
      </div>
    )}
    <h3 className="text-sm font-semibold text-ink">{title}</h3>
    {description && <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-muted">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Progress = ({ value, className }: { value: number; className?: string }) => (
  <div className={cn('h-2 w-full overflow-hidden rounded-full bg-ink/[0.07]', className)}>
    <div
      className="h-full rounded-full bg-brand transition-[width] duration-500 ease-out"
      style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
    />
  </div>
);

export const Checkbox = ({
  checked,
  indeterminate,
  onChange,
  label,
  className,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  className?: string;
}) => (
  <input
    type="checkbox"
    aria-label={label}
    checked={checked}
    ref={(el) => {
      if (el) el.indeterminate = Boolean(indeterminate) && !checked;
    }}
    onChange={(e) => onChange(e.target.checked)}
    className={cn(
      'focus-ring size-4 cursor-pointer rounded border-line text-brand accent-[var(--color-brand)]',
      className,
    )}
  />
);

export const Stat = ({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) => (
  <div>
    <div className="text-[11px] font-medium uppercase tracking-wide text-muted">{label}</div>
    <div className="mt-1 text-2xl font-semibold tabular-nums text-ink">{value}</div>
    {hint && <div className="mt-0.5 text-xs text-muted">{hint}</div>}
  </div>
);
