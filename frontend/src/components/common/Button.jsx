export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  loading = false,
  type = 'button',
  ...props
}) {
  const variants = {
    primary: 'bg-brand text-white hover:opacity-90 border-transparent',
    secondary: 'bg-surface-2 text-fg border-line hover:bg-line/40',
    outline: 'bg-transparent text-fg border-line hover:bg-surface-2',
    danger: 'bg-bad text-white hover:opacity-90 border-transparent',
    ghost: 'bg-transparent text-muted hover:text-fg hover:bg-surface-2 border-transparent',
  }

  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs gap-1.5 rounded-lg',
    md: 'px-3.5 py-2 text-sm gap-2 rounded-lg',
    lg: 'px-4 py-2.5 text-sm gap-2 rounded-xl',
  }

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  )
}
