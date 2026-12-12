import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { CookieConsent } from "@/components/cookie-consent";

async function renderConsent() {
  render(<CookieConsent />);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function openBanner() {
  await renderConsent();
  await userEvent.setup().click(screen.getByRole("button", { name: "Cookie choices" }));
  return screen.getByRole("dialog", { name: "Cookie choices" });
}

describe("CookieConsent", () => {
  beforeEach(() => window.localStorage.clear());

  it("shows only a small cookie button until tapped", async () => {
    await renderConsent();

    const cookie = screen.getByRole("button", { name: "Cookie choices" });
    expect(cookie).toHaveTextContent("🍪");
    expect(screen.queryByRole("dialog", { name: "Cookie choices" })).not.toBeInTheDocument();
  });

  it("shows nothing once a choice is saved", async () => {
    window.localStorage.setItem("cityfashion_cookie_consent", "declined");
    await renderConsent();

    expect(screen.queryByRole("button", { name: "Cookie choices" })).not.toBeInTheDocument();
  });

  it("offers two short choices", async () => {
    await openBanner();

    expect(screen.getByRole("button", { name: "OK" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Turn off" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
  });

  it("keeps its message short", async () => {
    const banner = await openBanner();

    expect(banner.textContent?.length ?? 0).toBeLessThan(140);
  });

  it("sits in a bottom corner, not across the top of the page", async () => {
    const banner = await openBanner();

    expect(banner.className).toMatch(/\bbottom-/);
    expect(banner.className).not.toMatch(/\btop-/);
  });

  it("saves Turn off and closes", async () => {
    const user = userEvent.setup();
    await openBanner();

    await user.click(screen.getByRole("button", { name: "Turn off" }));

    expect(window.localStorage.getItem("cityfashion_cookie_consent")).toBe("declined");
    expect(screen.queryByRole("dialog", { name: "Cookie choices" })).not.toBeInTheDocument();
  });

  it("saves the choice and closes", async () => {
    const user = userEvent.setup();
    await openBanner();

    await user.click(screen.getByRole("button", { name: "OK" }));

    expect(window.localStorage.getItem("cityfashion_cookie_consent")).toBe("accepted");
    expect(screen.queryByRole("dialog", { name: "Cookie choices" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cookie choices" })).not.toBeInTheDocument();
  });
});
