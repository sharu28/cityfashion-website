import Link from "next/link";

type SectionTitleProps = {
  title: string;
  /** Small line above the title. Use only when it says something the title does not. */
  eyebrow?: string;
  /** One short line under the title, e.g. "8 styles added this month". */
  body?: React.ReactNode;
  action?: React.ReactNode;
  seeAllHref?: string;
  seeAllLabel?: string;
  invert?: boolean;
  as?: "h1" | "h2" | "h3";
  id?: string;
  /** Smaller title, for sections inside a page (for example "More from Frocks" on a product). */
  size?: "lg" | "md";
};

/** The heading at the top of a shelf of styles. Big and plain, so each section is easy to find. */
export function SectionTitle({
  title,
  eyebrow,
  body,
  action,
  seeAllHref,
  seeAllLabel = "See all",
  invert = false,
  as: Heading = "h2",
  id,
  size = "lg",
}: SectionTitleProps) {
  const soft = invert ? "text-white/70" : "text-[var(--text-soft)]";
  const titleSize =
    size === "lg"
      ? "text-[1.875rem] sm:text-[2.75rem] lg:text-[3.25rem]"
      : "text-[1.5rem] sm:text-[2rem]";

  return (
    <div className="flex items-end justify-between gap-4 px-4 sm:px-6 lg:px-10">
      <div className="min-w-0">
        {eyebrow ? <p className={`mb-2 text-sm font-medium ${soft}`}>{eyebrow}</p> : null}
        <Heading id={id} className={`font-bold leading-[0.95] tracking-[-0.035em] ${titleSize}`}>
          {title}
        </Heading>
        {body ? <p className={`mt-2.5 max-w-xl text-sm leading-6 sm:text-base ${soft}`}>{body}</p> : null}
      </div>
      {action}
      {seeAllHref ? (
        <Link
          href={seeAllHref}
          className={`group inline-flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-semibold underline decoration-1 underline-offset-[6px] ${
            invert ? "decoration-white/40 hover:decoration-white" : "decoration-[var(--ink)]/30 hover:decoration-[var(--ink)]"
          }`}
        >
          {seeAllLabel}
          <svg aria-hidden width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </Link>
      ) : null}
    </div>
  );
}
