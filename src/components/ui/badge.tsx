import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-teal-500/20 text-teal-300 border-teal-500/30',
        secondary:
          'border-transparent bg-slate-800 text-slate-300 border-slate-700/50',
        destructive:
          'border-transparent bg-red-500/20 text-red-300 border-red-500/30',
        outline: 'text-slate-300 border-slate-700',
        success:
          'border-transparent bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
        amber:
          'border-transparent bg-amber-500/20 text-amber-300 border-amber-500/30',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
