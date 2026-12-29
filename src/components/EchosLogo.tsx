interface EchosLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

export function EchosLogo({
  variant = 'dark',
  size = 'md',
  showWordmark = true,
}: EchosLogoProps) {
  const iconSize = size === 'sm' ? 26 : size === 'lg' ? 38 : 30;
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';
  const wordColor = variant === 'dark' ? 'text-[#F4F7FC]' : 'text-[#080D18]';
  const strokePrimary = variant === 'dark' ? '#438BFF' : '#2563EB';
  const strokeCyan = variant === 'dark' ? '#39D5F2' : '#0891B2';
  const nodeFill = variant === 'dark' ? '#F4F7FC' : '#080D18';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Outer acoustic wave arcs converging into a location pin */}
        <path
          d="M20 4C11.716 4 5 10.58 5 18.7C5 24.42 8.75 29.27 14.2 31.65L20 37L25.8 31.65C31.25 29.27 35 24.42 35 18.7C35 10.58 28.284 4 20 4Z"
          stroke={strokePrimary}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Connected network wave inside */}
        <path
          d="M11.5 19H14.5L17.2 13L21.5 25L24.5 17L26.2 19H28.5"
          stroke={strokeCyan}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Network nodes */}
        <circle cx="17.2" cy="13" r="1.9" fill={nodeFill} />
        <circle cx="21.5" cy="25" r="1.9" fill={nodeFill} />
        <circle cx="24.5" cy="17" r="1.6" fill={strokeCyan} />
      </svg>
      {showWordmark && (
        <span
          className={`font-[var(--font-display)] font-bold tracking-[0.14em] ${textSize} ${wordColor}`}
        >
          ECHOS
        </span>
      )}
    </span>
  );
}
