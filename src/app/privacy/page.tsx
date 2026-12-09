import type { Metadata } from "next";

import { company, formattedWhatsAppNumber, whatsappUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How City Fashion uses order and website measurement data.",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      <p className="label text-[var(--text-soft)]">City Fashion</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-[-0.02em] sm:text-5xl">Privacy</h1>
      <p className="mt-4 max-w-2xl text-base leading-7 text-[var(--text-soft)]">
        This page explains the information used when you browse the catalog, place an order, or contact us.
      </p>

      <div className="mt-10 space-y-8 text-sm leading-7 text-[var(--text-soft)] sm:text-base">
        <section className="border-t border-[var(--line)] pt-6">
          <h2 className="label text-[0.8125rem] text-[var(--ink)]">Website measurement</h2>
          <p className="mt-3">
            Google Analytics and Cloudflare Web Analytics help us understand visits, product views, campaign sources, and WhatsApp support clicks. This can include device, browser, approximate location, referring page, and the pages used on this website.
          </p>
          <p className="mt-3">
            If you tap “Allow”, Meta Pixel (Facebook and Instagram) also gets the pages you open, the styles you view or add, and, when you place an order, the order number, pieces and product total. This helps us see which ads bring orders.
          </p>
          <p className="mt-3">
            We never send your name or WhatsApp number to Google or Meta. The order number is sent only if you tapped “Allow”. Google Analytics event-level and user-level data is configured to be retained for 14 months.
          </p>
          <p className="mt-3">
            We also keep simple counts on our own system, such as how many times a page was opened or a style was added to an order. These counts use no cookies and no visitor ID. They do not include your name, WhatsApp number, IP address, or device details.
          </p>
        </section>

        <section className="border-t border-[var(--line)] pt-6">
          <h2 className="label text-[0.8125rem] text-[var(--ink)]">Your choices</h2>
          <p className="mt-3">
            “Allow” permits Google analytics and advertising storage. “Only necessary” denies those storage permissions. Google tags receive these choices through Google Consent Mode and adjust their behaviour. You can reopen Cookie settings in the footer at any time.
          </p>
          <p className="mt-3">
            When measurement is not allowed, Cloudflare Web Analytics and Meta Pixel are not loaded. Google may still receive limited cookieless consent and measurement signals when storage is denied.
          </p>
        </section>

        <section className="border-t border-[var(--line)] pt-6">
          <h2 className="label text-[0.8125rem] text-[var(--ink)]">Your order</h2>
          <p className="mt-3">
            To process an order, we store your name, WhatsApp number, selected products, quantities, totals, order status, and order timestamps. Our staff use these details to call you, confirm delivery and payment, and complete the order.
          </p>
          <p className="mt-3">
            If you contact us on WhatsApp, WhatsApp receives the message and account information you send under its own terms and privacy practices.
          </p>
        </section>

        <section className="border-t border-[var(--line)] pt-6">
          <h2 className="label text-[0.8125rem] text-[var(--ink)]">Questions</h2>
          <p className="mt-3">
            Contact {company.name} at {company.address}, or on{" "}
            <a className="font-semibold text-[var(--ink)] underline underline-offset-4" href={whatsappUrl}>
              WhatsApp {formattedWhatsAppNumber}
            </a>
            .
          </p>
          <p className="mt-3 text-xs uppercase tracking-[0.12em]">Last updated: 2 September 2026</p>
        </section>
      </div>
    </main>
  );
}
