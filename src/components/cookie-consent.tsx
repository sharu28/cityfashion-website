"use client";

import Link from "next/link";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { consentStorageKey, startMetaPixel, stopMetaPixel, trackMetaPageView } from "@/lib/ad-tracking";

const consentKey = consentStorageKey;
const consentChangedEvent = "cityfashion:consent-changed";
const openConsentEvent = "cityfashion:open-cookie-settings";

type ConsentChoice = "accepted" | "declined";

function applyGoogleConsent(choice: ConsentChoice) {
  const state = choice === "accepted" ? "granted" : "denied";

  window.gtag?.("consent", "update", {
    ad_personalization: state,
    ad_storage: state,
    ad_user_data: state,
    analytics_storage: state,
  });
}

// "pending": no choice yet, so only a small cookie button shows. "open": the choice card shows.
type BannerState = "hidden" | "pending" | "open";

export function CookieConsent() {
  const [state, setState] = useState<BannerState>("hidden");

  useEffect(() => {
    let preference: string | null = null;

    try {
      preference = window.localStorage.getItem(consentKey);
    } catch {
      preference = null;
    }

    const showInitialChoice = window.setTimeout(() => {
      setState(preference !== "accepted" && preference !== "declined" ? "pending" : "hidden");
    }, 0);

    const openSettings = () => setState("open");
    window.addEventListener(openConsentEvent, openSettings);

    return () => {
      window.clearTimeout(showInitialChoice);
      window.removeEventListener(openConsentEvent, openSettings);
    };
  }, []);

  function saveChoice(choice: ConsentChoice) {
    try {
      window.localStorage.setItem(consentKey, choice);
    } catch {
      // The consent update still applies for this page when storage is unavailable.
    }

    applyGoogleConsent(choice);
    window.dispatchEvent(new CustomEvent<ConsentChoice>(consentChangedEvent, { detail: choice }));
    setState("hidden");
  }

  if (state === "hidden") {
    return null;
  }

  if (state === "pending") {
    return (
      // Just a cookie in the bottom-left corner, opposite the WhatsApp button, until the buyer taps it.
      <button
        type="button"
        onClick={() => setState("open")}
        aria-label="Cookie choices"
        aria-expanded={false}
        className="fixed bottom-[calc(1rem+var(--order-bar-h,0px))] left-3 z-[45] grid size-11 place-items-center rounded-full border border-[var(--line)] bg-white text-xl shadow-[0_4px_14px_rgba(0,0,0,0.12)] sm:bottom-[calc(1.25rem+var(--order-bar-h,0px))] sm:left-5"
      >
        <span aria-hidden="true">🍪</span>
      </button>
    );
  }

  return (
    // One quiet line in the bottom-left corner: clear of the header, the order bar and the WhatsApp button.
    <div
      className="fixed bottom-[calc(0.5rem+var(--order-bar-h,0px))] left-2 right-[4.75rem] z-[45] flex items-center gap-2 rounded-full border border-[var(--line)] bg-white/95 py-1.5 pl-4 pr-1.5 text-[var(--ink)] shadow-[0_4px_16px_rgba(0,0,0,0.06)] sm:bottom-[calc(1.25rem+var(--order-bar-h,0px))] sm:left-5 sm:right-auto"
      role="dialog"
      aria-label="Cookie choices"
      aria-live="polite"
    >
      <p className="min-w-0 flex-1 text-[0.6875rem] leading-4 text-[var(--text-soft)]">
        We use cookies.{" "}
        <Link href="/privacy" className="underline underline-offset-2">
          Privacy
        </Link>
      </p>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => saveChoice("accepted")}
          className="min-h-9 rounded-full bg-[var(--ink)] px-4 text-xs font-semibold text-white"
        >
          Allow
        </button>
        <button
          type="button"
          onClick={() => saveChoice("declined")}
          className="min-h-9 px-2 text-[0.6875rem] text-[var(--text-soft)] underline underline-offset-2"
        >
          Only necessary
        </button>
      </div>
    </div>
  );
}

const cloudflareBeaconToken = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN?.trim() ?? "";

export function ConsentAwareCloudflareAnalytics() {
  const [isEnabled, setIsEnabled] = useState(false);

  useEffect(() => {
    let preference: string | null = null;

    try {
      preference = window.localStorage.getItem(consentKey);
    } catch {
      preference = null;
    }

    const enableFromSavedChoice = window.setTimeout(() => setIsEnabled(preference === "accepted"), 0);
    const updateFromChoice = (event: Event) => {
      setIsEnabled((event as CustomEvent<ConsentChoice>).detail === "accepted");
    };

    window.addEventListener(consentChangedEvent, updateFromChoice);

    return () => {
      window.clearTimeout(enableFromSavedChoice);
      window.removeEventListener(consentChangedEvent, updateFromChoice);
    };
  }, []);

  if (!isEnabled || !cloudflareBeaconToken) {
    return null;
  }

  return (
    <Script
      src="https://static.cloudflareinsights.com/beacon.min.js"
      strategy="afterInteractive"
      data-cf-beacon={JSON.stringify({ token: cloudflareBeaconToken })}
    />
  );
}

/**
 * Meta Pixel, with the same rule as the Cloudflare beacon above: nothing is loaded or sent until the
 * visitor taps "Allow". It starts at once when they allow mid-visit, and stops when they change to
 * "Only necessary". One PageView is sent per page, also when the page changes without a reload.
 */
export function ConsentAwareMetaPixel() {
  const pathname = usePathname();
  const [isEnabled, setIsEnabled] = useState(false);

  useEffect(() => {
    let preference: string | null = null;

    try {
      preference = window.localStorage.getItem(consentKey);
    } catch {
      preference = null;
    }

    const enableFromSavedChoice = window.setTimeout(() => setIsEnabled(preference === "accepted"), 0);
    const updateFromChoice = (event: Event) => {
      const accepted = (event as CustomEvent<ConsentChoice>).detail === "accepted";
      if (!accepted) stopMetaPixel();
      setIsEnabled(accepted);
    };

    window.addEventListener(consentChangedEvent, updateFromChoice);

    return () => {
      window.clearTimeout(enableFromSavedChoice);
      window.removeEventListener(consentChangedEvent, updateFromChoice);
    };
  }, []);

  useEffect(() => {
    // The owner's dashboard is never measured.
    if (!isEnabled || pathname.startsWith("/admin")) return;
    if (startMetaPixel()) trackMetaPageView();
  }, [isEnabled, pathname]);

  return null;
}

export function CookieSettingsButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(openConsentEvent))}
      className="text-left hover:text-[var(--ink)]"
    >
      Cookie settings
    </button>
  );
}
