import { ReactNode } from 'react';

interface BadgeProps {
  children: ReactNode;
  variant?: 'default' | 'success' | 'danger' | 'warning' | 'info';
  className?: string;
}

const badgeVariants = {
  default: 'bg-navy-700 text-muted',
  success: 'bg-positive/20 text-positive',
  danger: 'bg-negative/20 text-negative',
  warning: 'bg-amber-500/20 text-amber-400',
  info: 'bg-accent/20 text-accent',
};

export function Badge({ children, variant = 'default', className = '' }: BadgeProps) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${badgeVariants[variant]} ${className}`}>
      {children}
    </span>
  );
}
