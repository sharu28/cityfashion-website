type MarqueeProps = {
  /** The line to show. It repeats to fill the width. */
  text: string;
  className?: string;
  /** How many times the line repeats in each copy. More for short lines. */
  repeat?: number;
};

/**
 * A line of text that moves sideways without a gap (see `.marquee` in globals.css).
 * Screen readers get the line once; the moving copies are hidden from them.
 * With reduced motion the line stands still and wraps.
 */
export function Marquee({ text, className = "", repeat = 3 }: MarqueeProps) {
  const copies = [0, 1].map((copy) => (
    <div key={copy} className="marquee-track" aria-hidden>
      {Array.from({ length: repeat }, (_, index) => (
        <span key={index} className="marquee-item">
          {text} ·
        </span>
      ))}
    </div>
  ));

  return (
    <div className={`marquee ${className}`.trim()}>
      <span className="sr-only">{text}</span>
      {copies}
    </div>
  );
}
