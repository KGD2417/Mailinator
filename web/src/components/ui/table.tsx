import type { HTMLAttributes, ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Table = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className="w-full overflow-x-auto">
    <table className={cn('w-full border-collapse text-sm', className)}>{children}</table>
  </div>
);

export const Th = ({ className, ...props }: HTMLAttributes<HTMLTableCellElement>) => (
  <th
    className={cn(
      'border-b border-line px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-muted',
      className,
    )}
    {...props}
  />
);

export const SortTh = ({
  label,
  field,
  sort,
  dir,
  onSort,
  className,
}: {
  label: string;
  field: string;
  sort: string;
  dir: 'asc' | 'desc';
  onSort: (field: string) => void;
  className?: string;
}) => (
  <Th className={cn('p-0', className)}>
    <button
      onClick={() => onSort(field)}
      className="focus-ring flex w-full items-center gap-1 px-4 py-2.5 text-left uppercase transition hover:text-ink"
    >
      {label}
      {sort === field ? (
        dir === 'asc' ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />
      ) : (
        <ChevronsUpDown className="size-3 opacity-30" />
      )}
    </button>
  </Th>
);

export const Td = ({ className, ...props }: HTMLAttributes<HTMLTableCellElement>) => (
  <td className={cn('border-b border-line/70 px-4 py-2.5 align-middle text-ink', className)} {...props} />
);

export const Tr = ({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) => (
  <tr className={cn('transition-colors hover:bg-canvas/70', className)} {...props} />
);
