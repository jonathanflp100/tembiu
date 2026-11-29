import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--brand-primary)] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer select-none',
  {
    variants: {
      variant: {
        default:
          'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] hover:brightness-95 shadow-sm',
        secondary:
          'bg-neutral-100 text-neutral-900 hover:bg-neutral-200',
        outline:
          'border border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-50',
        ghost:
          'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950',
        destructive:
          'bg-red-600 text-white hover:bg-red-700 shadow-sm',
        whatsapp:
          'bg-[#16A34A] text-white hover:bg-[#15803D] shadow-sm',
      },
      size: {
        default: 'min-h-[44px] px-5 py-2.5',
        sm: 'min-h-[44px] px-3.5 text-xs',
        lg: 'min-h-[50px] px-6 text-base',
        icon: 'min-h-[44px] min-w-[44px] p-0',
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

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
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
