import Image from "next/image";
import Link from "next/link";

import { populatedCategories, productsByCategory } from "@/lib/catalog";

type CategoryTabsProps = {
  activeSlug?: string;
  className?: string;
};

type Tab = {
  slug: string;
  name: string;
  href: string;
  /** A small round photo, so each pill shows what is inside. */
  image?: string | null;
  icon?: "grid" | "tag";
};

function TabIcon({ icon }: { icon: "grid" | "tag" }) {
  return (
    <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      {icon === "grid" ? (
        <>
          <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
          <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
          <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
        </>
      ) : (
        <>
          <path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8-9 9z" />
          <circle cx="8.5" cy="8.5" r="1.5" />
        </>
      )}
    </svg>
  );
}

/**
 * Category pills: a round photo and a short name, so buyers can see they are buttons.
 * One swipeable row on phones; wraps onto two rows on wide screens.
 */
export function CategoryTabs({ activeSlug, className = "" }: CategoryTabsProps) {
  const tabs: Tab[] = [
    { slug: "all", name: "All styles", href: "/#all-styles", icon: "grid" },
    { slug: "clearance", name: "Clearance", href: "/clearance", icon: "tag" },
    ...populatedCategories.map((category) => ({
      slug: category.slug,
      name: category.name,
      href: `/category/${category.slug}`,
      image: productsByCategory(category.slug).find((product) => product.coverImage)?.coverImage ?? null,
    })),
  ];

  return (
    <nav aria-label="Categories" className={`relative ${className}`.trim()}>
      <ul className="no-scrollbar flex snap-x gap-2 overflow-x-auto scroll-px-4 px-4 py-1 sm:scroll-px-6 sm:px-6 lg:flex-wrap lg:overflow-visible lg:px-10">
        {tabs.map((tab) => {
          const isActive = tab.slug === activeSlug;
          const isDeal = tab.slug === "clearance";
          const tone = isActive
            ? "border-[var(--ink)] bg-[var(--ink)] text-white"
            : isDeal
              ? "border-[var(--deal)]/25 bg-[var(--deal-soft)] text-[var(--deal)] hover:border-[var(--deal)]"
              : "border-[var(--line)] bg-white text-[var(--ink)] hover:border-[var(--ink)]";
          return (
            <li key={tab.slug} className="snap-start">
              <Link
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className={`group inline-flex h-12 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full border py-1.5 pl-1.5 pr-4 text-sm font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition-[border-color,background-color,transform] duration-150 active:scale-[0.97] ${tone}`}
              >
                <span
                  className={`relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-full ${
                    isActive ? "bg-white/15" : isDeal ? "bg-white" : "bg-[var(--fill)]"
                  }`}
                >
                  {tab.image ? (
                    <Image src={tab.image} alt="" fill sizes="36px" className="object-cover object-top" />
                  ) : tab.icon ? (
                    <TabIcon icon={tab.icon} />
                  ) : null}
                </span>
                {tab.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
