import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

type ButtonVariant = 'default' | 'primary' | 'danger'

export function buttonStyles({ variant = 'default', className }: { variant?: ButtonVariant; className?: string } = {}) {
  const colors = { default: 'border-border bg-card hover:bg-accent', primary: 'border-transparent bg-primary text-primary-foreground hover:opacity-90', danger: 'border-transparent bg-destructive text-destructive-foreground hover:opacity-90' }
  return cn('inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50', colors[variant], className)
}

export function Button({ className, type = 'button', variant = 'default', ...props }: ComponentProps<'button'> & { variant?: ButtonVariant }) {
  return <button type={type} className={buttonStyles({ variant, className })} {...props} />
}
