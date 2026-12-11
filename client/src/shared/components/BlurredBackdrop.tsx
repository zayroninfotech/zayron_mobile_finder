// # BlurredBackdrop Component
// Frosted glass backdrop effect

interface BlurredBackdropProps {
  children: React.ReactNode
  className?: string
  intensity?: 'light' | 'medium' | 'heavy'
}

const intensityClasses = {
  light: 'backdrop-blur-sm bg-white/70',
  medium: 'backdrop-blur-md bg-white/50',
  heavy: 'backdrop-blur-lg bg-white/30',
}

export function BlurredBackdrop({
  children,
  className = '',
  intensity = 'medium',
}: BlurredBackdropProps) {
  return (
    <div className={`${intensityClasses[intensity]} ${className}`}>
      {children}
    </div>
  )
}
