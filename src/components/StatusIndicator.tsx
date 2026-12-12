import { AlertOctagon, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { ValidationStatus } from '../../shared/types.ts';

interface StatusIndicatorProps {
  status: ValidationStatus;
  compact?: boolean;
}

export function StatusIndicator({ status, compact = false }: StatusIndicatorProps) {
  if (status === 'valid') {
    return (
      <span className="inline-flex items-center gap-1.5 font-medium text-[#16A34A] whitespace-nowrap">
        <CheckCircle2 className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
        <span className={compact ? 'text-xs' : 'text-sm'}>Validated</span>
      </span>
    );
  }

  if (status === 'mismatch') {
    return (
      <span className="inline-flex items-center gap-1.5 font-medium text-[#DC2626] whitespace-nowrap">
        <AlertOctagon className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
        <span className={compact ? 'text-xs' : 'text-sm'}>Mismatch Detected</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 font-medium text-[#D97706] whitespace-nowrap">
      <AlertTriangle className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
      <span className={compact ? 'text-xs' : 'text-sm'}>Needs Review</span>
    </span>
  );
}
