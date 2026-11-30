type LogoMarkProps = {
  className?: string;
  /** Rendered height in CSS pixels. Width follows the mark's aspect ratio. */
  height?: number;
  /** `light` turns the indigo D white so it stays visible on dark brand backgrounds. */
  variant?: "color" | "light";
};

const MARK_ASPECT = 1008 / 1290;

/**
 * Icon-only Defentra mark (indigo D + orange chevron).
 * Decorative when placed next to the wordmark; alt stays empty.
 */
export function LogoMark({
  className,
  height = 36,
  variant = "color",
}: LogoMarkProps) {
  const src =
    variant === "light" ? "/logo-mark-light.svg" : "/logo-mark.svg";
  const width = Math.round(height * MARK_ASPECT);

  return (
    <img
      className={className}
      src={src}
      alt=""
      width={width}
      height={height}
      draggable={false}
    />
  );
}
