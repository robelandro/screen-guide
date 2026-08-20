import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-xs font-semibold ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 cursor-pointer select-none active:scale-[0.98]',
  {
    variants: {
      variant: {
        default:
          'bg-emerald-600/90 text-white shadow-sm hover:bg-emerald-600 hover:shadow-emerald-950/50 hover:shadow-md border border-emerald-500/30',
        brand:
          'bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-sm hover:from-teal-500 hover:to-cyan-500 hover:shadow-teal-950/50 hover:shadow-md border border-teal-500/30',
        destructive:
          'bg-red-600/20 text-red-400 border border-red-500/30 hover:bg-red-600 hover:text-white',
        outline:
          'border border-slate-700/60 bg-slate-900/60 hover:bg-slate-800/80 hover:text-slate-100 text-slate-300',
        secondary:
          'bg-slate-800/80 text-slate-200 hover:bg-slate-700/80 border border-slate-700/50',
        ghost:
          'hover:bg-slate-800/60 hover:text-slate-100 text-slate-400',
        link: 'text-teal-400 underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-3.5 py-2',
        sm: 'h-8 rounded-md px-2.5 text-xs',
        lg: 'h-10 rounded-md px-6 text-sm',
        icon: 'h-8 w-8',
        iconSm: 'h-7 w-7 p-1',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
