import { cn } from "@/lib/cn";

/**
 * Sunset Group emblem: the group's sun, tower, palm and wave mark,
 * redrawn as clean SVG so it stays sharp at every size.
 */
function EmblemShape() {
  return (
    <g>
      {/* sun behind the buildings */}
      <circle cx="43" cy="82" r="15" fill="#E52329" />

      {/* short left tower */}
      <path d="M47 50l8-5 8 5v44H47z" fill="#C6CACD" />
      <path d="M55 45l8 5v44h-8z" fill="#9CA1A5" />
      <path d="M49 55h5M49 61h5M49 67h5M49 73h5M49 79h5M49 85h5" stroke="#8B9094" strokeWidth="1" opacity="0.55" />
      <path d="M58 53h4M58 59h4M58 65h4M58 71h4M58 77h4M58 83h4" stroke="#7D8286" strokeWidth="1" opacity="0.45" />

      {/* main tower */}
      <path d="M63 22l5-10 9 4 5 6v72H63z" fill="#7C8287" />
      <path d="M68 12l9 4 5 6v72h-7V24z" fill="#A6ABAF" />
      <path d="M75 16l7 6v72h-7z" fill="#8D9296" />
      <path d="M65 28h6M65 35h6M65 42h6M65 49h6M65 56h6M65 63h6M65 70h6M65 77h6M65 84h6" stroke="#646A6E" strokeWidth="1.1" opacity="0.5" />
      <path d="M73 24h8M73 31h8M73 38h8M73 45h8M73 52h8M73 59h8M73 66h8M73 73h8M73 80h8" stroke="#787E82" strokeWidth="1.1" opacity="0.45" />

      {/* right tower */}
      <path d="M82 50l8 5v44h-8z" fill="#B9BDC0" />
      <path d="M90 55l8-4v48H90z" fill="#A2A7AB" />
      <path d="M84 58h4M84 65h4M84 72h4M84 79h4M84 86h4" stroke="#8A8F93" strokeWidth="1" opacity="0.5" />

      {/* wave */}
      <path
        d="M8 92c8-5 15-5 23-1s15 4 23 0 15-4 23 0 15 4 23 0 12-4 20-1v9c-8 4-15 4-23 0s-15-4-23 0-15 4-23 0-15-4-23 0-12 4-17 2z"
        fill="#1D74B8"
      />
      <path
        d="M18 97c6-3 12-3 18 0s12 3 18 0 12-3 18 0 12 3 18 0 10-2 14-1"
        fill="none"
        stroke="#8ECBEA"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* palm tree */}
      <path d="M99 95c1-8 2-16 5-24" stroke="#1E9E45" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      <path d="M103 71c-6-3-11-2-15 3M103 71c-3-6-1-12 4-15M103 71c5-3 11-2 14 3M103 71c6 2 8 8 6 13M103 71c-6 3-8 9-6 14" stroke="#1E9E45" strokeWidth="2.9" fill="none" strokeLinecap="round" />
      <circle cx="101" cy="75" r="2" fill="#1E9E45" />
      <circle cx="106" cy="76" r="1.7" fill="#1E9E45" />

      {/* birds */}
      <path d="M21 47c2-3 4-3 6 0M30 41c2-3 4-3 6 0M39 47c2-3 4-3 6 0" stroke="#2B2B2B" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </g>
  );
}

export function LogoMark({
  className,
  variant = "default",
}: {
  className?: string;
  variant?: "default" | "light";
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[24%] bg-white",
        variant === "light" ? "shadow-sm" : "ring-1 ring-black/5",
        className,
      )}
      role="img"
      aria-label="Sunset Group logo"
    >
      {/* Inset by sizing the SVG, not with % padding (that is measured from the parent's width). */}
      <svg viewBox="0 0 120 120" className="h-[88%] w-[88%]" aria-hidden="true">
        <EmblemShape />
      </svg>
    </span>
  );
}

/**
 * Full Sunset Group lockup: emblem, curved tagline and wordmark.
 * Used on sign-in, password reset and other brand moments.
 */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 360"
      className={cn("shrink-0", className)}
      role="img"
      aria-label="Sunset Group — Luxury & Recreation with Ethical Hospitality"
    >
      <rect width="360" height="360" rx="18" fill="#FFFFFF" />
      <path
        d="M52 128A136 136 0 0 1 308 128"
        fill="none"
        stroke="#E52329"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path id="sunset-tagline-path" d="M65 128A124 124 0 0 1 295 128" fill="none" />
      <text fill="#1E9E45" fontFamily="Georgia, 'Times New Roman', serif" fontSize="12">
        <textPath href="#sunset-tagline-path" startOffset="3%">
          Luxury &amp; Recreation
        </textPath>
      </text>
      <text fill="#1E9E45" fontFamily="Georgia, 'Times New Roman', serif" fontSize="12">
        <textPath href="#sunset-tagline-path" startOffset="54%">
          with Ethical Hospitality
        </textPath>
      </text>

      <g transform="translate(90 60) scale(1.5)">
        <EmblemShape />
      </g>

      <text
        x="180"
        y="309"
        textAnchor="middle"
        fill="#1E9E45"
        fontFamily="'Arial Rounded MT Bold', 'Trebuchet MS', Verdana, sans-serif"
        fontSize="82"
        fontWeight="800"
        letterSpacing="-2"
      >
        Sunset
      </text>
      <text
        x="187"
        y="341"
        textAnchor="middle"
        fill="#1E9E45"
        fontFamily="Arial, Helvetica, sans-serif"
        fontSize="19"
        fontWeight="700"
        letterSpacing="14"
      >
        GROUP
      </text>
    </svg>
  );
}
