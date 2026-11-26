import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiGet, streamPost } from "./api";

/** A fetch Response whose body arrives in the given chunks, as a real stream would. */
const streamOf = (chunks: string[]) =>
  new Response(
    new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
        controller.close();
      },
    }),
  );

afterEach(() => vi.unstubAllGlobals());

describe("streamPost", () => {
  it("hands each server-sent event to onEvent, even when one is split across chunks", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => streamOf([
      'event: sql\ndata: {"sql":"SELECT 1"}\n\nevent: tok',
      'en\ndata: "Hel"\n\nevent: token\ndata: "lo"\n\n',
    ])));
    const events: [string, unknown][] = [];
    await streamPost("/ask", { question: "hi" }, (event, data) => events.push([event, data]));
    expect(events).toEqual([
      ["sql", { sql: "SELECT 1" }],
      ["token", "Hel"],
      ["token", "lo"],
    ]);
  });

  it("throws the API's error when the stream never starts", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      Response.json({ success: false, message: "Too many requests", code: "RATE_LIMITED" }, { status: 429 }),
    ));
    await expect(streamPost("/ask", {}, () => {})).rejects.toMatchObject({ status: 429, code: "RATE_LIMITED" });
  });
});

describe("apiGet", () => {
  it("returns the response's data", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ success: true, data: { status: "ok" } })));
    expect(await apiGet("/health")).toEqual({ status: "ok" });
  });

  it("reports an unreachable API as a NETWORK error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    const error: unknown = await apiGet("/health").catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("NETWORK");
  });
});
