/**
 * Ruban décoratif vert Softio (deux vagues claires translucides) pour le fond du panneau principal.
 * À placer dans un conteneur positionné ; il ne capte aucun clic et suit la couleur d'accent du thème.
 */
export function Ribbon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 1440 220"
      preserveAspectRatio="none"
      className={className}
    >
      <path
        d="M0 120C240 40 420 190 720 120C1000 55 1200 20 1440 70V220H0Z"
        fill="var(--color-brand-500, #078d84)"
        fillOpacity="0.09"
      />
      <path
        d="M0 160C260 110 480 215 780 160C1060 108 1250 95 1440 130V220H0Z"
        fill="var(--color-brand-500, #078d84)"
        fillOpacity="0.15"
      />
      <path
        d="M0 160C260 110 480 215 780 160C1060 108 1250 95 1440 130"
        fill="none"
        stroke="var(--color-brand-500, #078d84)"
        strokeOpacity="0.35"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
