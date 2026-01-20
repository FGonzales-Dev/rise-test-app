import { TableHead } from '@/components/ui/table';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { SortDirection } from '@/hooks/useTableSort';
import { cn } from '@/lib/utils';
import { getTimezoneLabel, TimezonePreference } from '@/lib/timezone';

interface TimezoneTableHeadProps {
  children: React.ReactNode;
  preference: TimezonePreference;
  sortKey?: string;
  currentSortKey?: string | null;
  direction?: SortDirection;
  onSort?: (key: string) => void;
  className?: string;
}

export const TimezoneTableHead = ({
  children,
  preference,
  sortKey,
  currentSortKey,
  direction,
  onSort,
  className,
}: TimezoneTableHeadProps) => {
  const isActive = sortKey && currentSortKey === sortKey;
  const isSortable = sortKey && onSort;

  const content = (
    <div className="flex items-center gap-1">
      <span>{children}</span>
      <span className="text-xs text-muted-foreground font-normal">
        ({getTimezoneLabel(preference)})
      </span>
      {isSortable && (
        <span className="ml-1">
          {isActive && direction === 'asc' ? (
            <ArrowUp className="h-3.5 w-3.5 text-foreground" />
          ) : isActive && direction === 'desc' ? (
            <ArrowDown className="h-3.5 w-3.5 text-foreground" />
          ) : (
            <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/50" />
          )}
        </span>
      )}
    </div>
  );

  if (isSortable) {
    return (
      <TableHead
        className={cn('cursor-pointer select-none hover:bg-muted/50 transition-colors', className)}
        onClick={() => onSort(sortKey)}
      >
        {content}
      </TableHead>
    );
  }

  return (
    <TableHead className={className}>
      {content}
    </TableHead>
  );
};
