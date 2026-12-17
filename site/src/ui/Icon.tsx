import type { LucideIcon } from 'lucide-react'

export interface IconProps {
  icon: LucideIcon
  /** 16 in buttons and nav, 14 in chips and tree rows. */
  size?: 14 | 16
  className?: string
}

/** A decorative lucide line icon in the course's one size and stroke. */
export function Icon({ icon: Glyph, size = 16, className }: IconProps) {
  return <Glyph size={size} strokeWidth={1.75} className={className} aria-hidden="true" focusable="false" />
}
