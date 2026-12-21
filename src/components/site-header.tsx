"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { useOrderCart } from "@/components/order-cart-provider";
import { allProducts, buildWhatsAppLink, populatedCategories } from "@/lib/catalog";
import { company } from "@/lib/site";

const MAX_RESULTS = 6;

const sectionLinks = [
  { href: "/#new-arrivals", label: "New arrivals" },
  { href: "/#retailer-deals", label: "Deals for shops" },
  { href: "/clearance", label: "Clearance", deal: true },
  { href: "/#all-styles", label: "All styles" },
];

const helpLinks = [
  { href: "/#how-to-order", label: "How ordering works" },
  { href: "/#visit-us", label: "Visit the shop" },
  { href: "/order", label: "My order" },
];

function searchProducts(query: string) {
  if (!query) return [];
  return allProducts
    .filter((product) =>
      [product.id, product.title, product.categoryMeta.name, ...product.colors].join(" ").toLowerCase().includes(query),
    )
    .slice(0, MAX_RESULTS);
}

function SearchIcon({ size = 20 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function SiteHeader() {
  const { summary } = useOrderCart();
  const styleCount = summary.styleCount;
  const pathname = usePathname();

  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());
  const results = useMemo(() => searchProducts(deferredQuery), [deferredQuery]);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuId = useId();
  const searchId = useId();

  // A new page closes the menu and the search.
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setMenuOpen(false);
    setSearchOpen(false);
    setQuery("");
  }

  // The page behind the menu does not scroll, and Esc closes whatever is open.
  useEffect(() => {
    if (!menuOpen && !searchOpen) return;
    const previous = document.body.style.overflow;
    if (menuOpen) document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen, searchOpen]);

  useEffect(() => {
    if (searchOpen) inputRef.current?.focus();
  }, [searchOpen]);

  const closeAll = () => {
    setMenuOpen(false);
    setSearchOpen(false);
    setQuery("");
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--line)] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-2 sm:px-4 lg:px-10">
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setSearchOpen(false);
              setMenuOpen((open) => !open);
            }}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            className="flex h-11 items-center gap-2 rounded-full px-2.5 text-sm font-semibold hover:bg-[var(--fill)] xl:hidden"
          >
            {menuOpen ? (
              <CloseIcon />
            ) : (
              <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M4 7h16M4 12h16M4 17h10" />
              </svg>
            )}
            <span className="hidden sm:inline">Menu</span>
          </button>
          <Link
            href="/"
            aria-label={`${company.name} home`}
            onClick={closeAll}
            className="flex min-w-0 items-center gap-2 px-1 sm:px-2 xl:px-0"
          >
            <Image src="/brand/mannequin-icon.png" alt="City Fashion" width={32} height={32} className="size-8 shrink-0 rounded-md object-cover" priority />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[0.95rem] font-bold uppercase tracking-[0.22em]">{company.name}</span>
              <span className="hidden text-[0.625rem] font-medium normal-case tracking-normal text-[var(--text-soft)] lg:block">
                Wholesale ladies wear · Pettah, Colombo 11
              </span>
            </span>
          </Link>
        </div>

        <nav aria-label="Main" className="hidden items-center gap-4 text-xs font-medium uppercase tracking-[0.1em] xl:flex">
          <Link href="/#new-arrivals" className="hover:underline hover:underline-offset-4">
            New arrivals
          </Link>
          <Link href="/clearance" className="font-bold hover:underline hover:underline-offset-4">
            Clearance
          </Link>
          {populatedCategories.map((category) => (
            <Link key={category.slug} href={`/category/${category.slug}`} className="hover:underline hover:underline-offset-4">
              {category.shortName}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setSearchOpen((open) => !open);
            }}
            aria-label={searchOpen ? "Close search" : "Search styles"}
            aria-expanded={searchOpen}
            aria-controls={searchId}
            className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[var(--fill)]"
          >
            {searchOpen ? <CloseIcon /> : <SearchIcon />}
          </button>
          <Link
            href="/order"
            aria-label={`Order, ${styleCount} ${styleCount === 1 ? "style" : "styles"}`}
            className="relative flex h-11 w-11 items-center justify-center rounded-full hover:bg-[var(--fill)]"
          >
            <svg aria-hidden width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M5 8h14l-1 12H6z" />
              <path d="M9 8a3 3 0 0 1 6 0" />
            </svg>
            {styleCount > 0 ? (
              <span className="absolute right-0.5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--ink)] px-1 text-[0.625rem] font-semibold text-white">
                {styleCount}
              </span>
            ) : null}
          </Link>
        </div>
      </div>

      {searchOpen ? (
        <div id={searchId} className="border-t border-[var(--line)] bg-white">
          <div className="mx-auto max-w-[1440px] px-3 py-3 sm:px-6 lg:px-10">
            <form
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                inputRef.current?.blur();
              }}
              className="mx-auto max-w-2xl"
            >
              <label className="flex h-12 items-center gap-3 rounded-full border border-[var(--line)] bg-[var(--fill)] px-4 focus-within:border-[var(--ink)] focus-within:bg-white">
                <span className="text-[var(--text-soft)]">
                  <SearchIcon size={18} />
                </span>
                <input
                  ref={inputRef}
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Style code, name or colour"
                  aria-label="Search styles"
                  enterKeyHint="search"
                  className="min-w-0 flex-1 bg-transparent text-base text-[var(--ink)] outline-none placeholder:text-[var(--text-soft)]"
                />
              </label>
            </form>

            {deferredQuery ? (
              <div className="mt-4" aria-live="polite">
                {results.length > 0 ? (
                  <ul className="grid max-h-[calc(100dvh-9.5rem)] grid-cols-2 gap-x-3 gap-y-5 overflow-y-auto pb-2 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-6">
                    {results.map((product) => (
                      <li key={product.slug}>
                        <Link
                          href={`/products/${product.slug}`}
                          onClick={closeAll}
                          className="group block rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--ink)]"
                        >
                          <span className="relative block aspect-[3/4] overflow-hidden rounded-xl bg-[var(--fill)]">
                            {product.coverImage ? (
                              <Image
                                src={product.coverImage}
                                alt=""
                                fill
                                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 17vw"
                                className="object-cover object-top"
                              />
                            ) : null}
                          </span>
                          <span className="mt-2 block px-1">
                            <span className="line-clamp-2 text-sm font-semibold leading-snug group-hover:underline group-hover:underline-offset-4">{product.title}</span>
                            <span className="mt-0.5 block text-xs text-[var(--text-soft)]">
                              {product.categoryMeta.name} · from {product.startingPrice}
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mx-auto max-w-2xl px-2 py-3 text-sm text-[var(--text-soft)]">No styles found. Try a style code, like 4125.</p>
                )}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Rendered on the body: the header's blur would otherwise trap a fixed panel inside it. */}
      {menuOpen ? createPortal(
        <div
          id={menuId}
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className="fixed inset-0 z-[70] overflow-y-auto bg-white xl:hidden"
        >
          <div className="sticky top-0 flex h-14 items-center justify-between border-b border-[var(--line)] bg-white px-2 sm:px-4">
            <span className="flex items-center gap-2 px-3">
              <Image src="/brand/mannequin-icon.png" alt="City Fashion" width={32} height={32} className="size-8 rounded-md object-cover" />
              <span className="text-[0.95rem] font-bold uppercase tracking-[0.22em]">{company.name}</span>
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
              className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[var(--fill)]"
            >
              <CloseIcon />
            </button>
          </div>
          <nav aria-label="Menu links" className="mx-auto max-w-xl px-4 pb-10 pt-4 sm:px-6">
            <ul className="grid grid-cols-2 gap-2">
              {sectionLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={closeAll}
                    className={`flex h-14 items-center justify-between rounded-2xl px-4 text-[0.9375rem] font-semibold ${
                      link.deal ? "bg-[var(--deal-soft)] text-[var(--deal)]" : "bg-[var(--fill)]"
                    }`}
                  >
                    {link.label}
                    <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </Link>
                </li>
              ))}
            </ul>

            <p className="mt-7 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-soft)]">Categories</p>
            <ul className="mt-2 divide-y divide-[var(--line)] border-y border-[var(--line)]">
              {populatedCategories.map((category) => (
                <li key={category.slug}>
                  <Link
                    href={`/category/${category.slug}`}
                    onClick={closeAll}
                    aria-current={pathname === `/category/${category.slug}` ? "page" : undefined}
                    className="flex min-h-13 items-center justify-between py-3.5 text-base font-medium aria-[current=page]:font-bold"
                  >
                    {category.name}
                    <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-[var(--text-soft)]">
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </Link>
                </li>
              ))}
            </ul>

            <ul className="mt-6 space-y-1">
              {helpLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} onClick={closeAll} className="flex min-h-11 items-center text-sm font-medium text-[var(--text-soft)] hover:text-[var(--ink)]">
                    {link.label}
                    {link.href === "/order" && styleCount > 0 ? ` (${styleCount})` : null}
                  </Link>
                </li>
              ))}
            </ul>

            <a
              href={buildWhatsAppLink()}
              target="_blank"
              rel="noreferrer"
              className="mt-6 flex h-12 items-center justify-center rounded-full bg-[var(--whatsapp)] text-sm font-semibold text-white"
            >
              Ask on WhatsApp
            </a>
          </nav>
        </div>,
        document.body,
      ) : null}
    </header>
  );
}
