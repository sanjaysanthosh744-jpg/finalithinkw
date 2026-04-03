import { cn } from '@/lib/utils';

export const BUButton = ({ className, variant = 'primary', ...props }: any) => {
  const variants: Record<string, string> = {
    primary: 'bg-primary text-primary-foreground hover:bg-teal-600',
    secondary: 'bg-card text-secondary-foreground border border-border hover:bg-accent',
    ghost: 'bg-transparent text-muted-foreground hover:bg-muted',
    danger: 'bg-destructive text-destructive-foreground hover:opacity-90',
  };
  return (
    <button 
      className={cn('px-4 py-2 rounded-xl font-medium transition-all active:scale-95 disabled:opacity-50', variants[variant], className)} 
      {...props} 
    />
  );
};

export const BUInput = ({ className, ...props }: any) => (
  <input 
    className={cn('w-full px-4 py-3 rounded-xl border border-border bg-card focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all', className)} 
    {...props} 
  />
);

export const BUCard = ({ children, className }: any) => (
  <div className={cn('bg-card rounded-2xl shadow-sm border border-border p-4', className)}>
    {children}
  </div>
);
