import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";

const palettes = [
  "bg-primary text-white",
  "bg-accent-soft text-accent",
  "bg-success-soft text-success",
  "bg-info-soft text-info",
  "bg-warning-soft text-warning",
];

function paletteFor(name: string) {
  let sum = 0;
  for (const character of name) sum += character.charCodeAt(0);
  return palettes[sum % palettes.length];
}

export function Avatar({
  name,
  size = "md",
  className,
}: {
  name?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizes = {
    sm: "h-8 w-8 text-xs",
    md: "h-10 w-10 text-sm",
    lg: "h-12 w-12 text-base",
  };
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold",
        sizes[size],
        paletteFor(name ?? "?"),
        className,
      )}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
