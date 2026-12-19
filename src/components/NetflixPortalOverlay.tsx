interface NetflixPortalOverlayProps {
  active: boolean;
  accentColor: string;
  label: string;
}

const RIBBONS = [
  { left: '8%', width: '4%', delay: '0ms', opacity: 0.55 },
  { left: '16%', width: '7%', delay: '40ms', opacity: 0.78 },
  { left: '28%', width: '3.5%', delay: '80ms', opacity: 0.65 },
  { left: '36%', width: '9%', delay: '20ms', opacity: 0.92 },
  { left: '48%', width: '5%', delay: '60ms', opacity: 0.88 },
  { left: '57%', width: '8%', delay: '30ms', opacity: 0.9 },
  { left: '69%', width: '4%', delay: '70ms', opacity: 0.7 },
  { left: '78%', width: '6.5%', delay: '45ms', opacity: 0.8 },
  { left: '89%', width: '3.5%', delay: '90ms', opacity: 0.6 },
];

export function NetflixPortalOverlay({
  active,
  accentColor,
  label,
}: NetflixPortalOverlayProps) {
  if (!active) return null;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-45 overflow-hidden bg-black/75"
      data-testid="netflix-portal-overlay"
      aria-hidden="true"
    >
      {/* Vertical Netflix-style kinetic light-streak ribbons */}
      <div className="animate-netflix-ribbons absolute inset-0 flex items-center justify-center">
        {RIBBONS.map((r, idx) => (
          <div
            key={idx}
            className="animate-netflix-streak absolute inset-y-0"
            style={{
              left: r.left,
              width: r.width,
              opacity: r.opacity,
              animationDelay: r.delay,
              background: `linear-gradient(to bottom, transparent 0%, ${accentColor} 28%, #ffffff 50%, ${accentColor} 72%, transparent 100%)`,
              boxShadow: `0 0 28px ${accentColor}`,
            }}
          />
        ))}
      </div>

      {/* Central emerging store emblem */}
      <div className="animate-netflix-title absolute inset-0 flex items-center justify-center">
        <span
          className="font-display text-4xl tracking-[0.16em] text-white drop-shadow-[0_0_32px_rgba(255,42,31,0.85)] md:text-6xl"
        >
          {label}
        </span>
      </div>
    </div>
  );
}
