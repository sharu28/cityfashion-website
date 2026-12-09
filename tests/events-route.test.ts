// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const run = vi.fn();
const bind = vi.fn((..._values: unknown[]) => ({ run }));
const prepare = vi.fn((_sql: string) => ({ bind }));
const getOrdersDb = vi.fn(() => ({ prepare }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/cloudflare-bindings", () => ({ getOrdersDb: () => getOrdersDb() }));
// Outside a Worker there is no request context, so the route waits for the write itself.
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => {
    throw new Error("no context");
  },
}));

const { POST } = await import("@/app/api/events/route");

const phone =
  "Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

function post(body: string, headers: Record<string, string> = {}) {
  return POST(
    new Request("https://cityfashion.shop/api/events", {
      method: "POST",
      body,
      headers: { "user-agent": phone, "content-type": "text/plain;charset=UTF-8", ...headers },
    }),
  );
}

beforeEach(() => {
  run.mockReset().mockResolvedValue({});
  bind.mockClear();
  prepare.mockClear();
  getOrdersDb.mockClear();
});

describe("POST /api/events", () => {
  it("saves a good event and answers 204 with no body", async () => {
    const response = await post(
      JSON.stringify({ event: "add_to_order", productId: "1390", source: "facebook", path: "/products/x?utm=1" }),
      { "cf-connecting-ip": "203.0.113.9", cookie: "cf_source=meta" },
    );

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(run).toHaveBeenCalledOnce();
    const values = bind.mock.calls[0];
    expect(values.slice(1, 5)).toEqual(["add_to_order", "1390", "facebook", "/products/x"]);
    // Nothing about the visitor is stored.
    const stored = JSON.stringify(values);
    expect(stored).not.toContain("203.0.113.9");
    expect(stored).not.toContain("Mozilla");
    expect(stored).not.toContain("cf_source");
    expect(prepare.mock.calls[0][0]).not.toMatch(/ip|user_agent|phone|name/i);
  });

  it.each([
    ["an unknown event", JSON.stringify({ event: "purchase" }), {}],
    ["a body that is not JSON", "hello", {}],
    ["an empty body", "", {}],
    ["a body over 1 KB", JSON.stringify({ event: "page_view", source: "x".repeat(2000) }), {}],
    ["a bot", JSON.stringify({ event: "page_view" }), { "user-agent": "Googlebot/2.1 (+http://www.google.com/bot.html)" }],
    ["another website", JSON.stringify({ event: "page_view" }), { "sec-fetch-site": "cross-site" }],
  ])("answers 204 and saves nothing for %s", async (_label, body, headers) => {
    const response = await post(body, headers);

    expect(response.status).toBe(204);
    expect(run).not.toHaveBeenCalled();
  });

  it("still answers 204 when the database fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    run.mockRejectedValue(new Error("D1 is down"));

    const response = await post(JSON.stringify({ event: "page_view", path: "/" }), { "sec-fetch-site": "same-origin" });

    expect(response.status).toBe(204);
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it("still answers 204 when the database binding is missing", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    getOrdersDb.mockImplementationOnce(() => {
      throw new Error("ORDERS_DB binding is missing.");
    });

    const response = await post(JSON.stringify({ event: "page_view" }));

    expect(response.status).toBe(204);
    errorSpy.mockRestore();
  });
});
