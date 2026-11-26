import type { AddressInfo } from "net";
import type { Server } from "http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./app";

// The real app on a random port, called over HTTP.
let server: Server;
let base: string;

beforeAll(() => {
  server = createApp().listen(0);
  base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
});
afterAll(() => {
  server.close();
});

describe("app", () => {
  it("answers the health check", async () => {
    const res = await fetch(`${base}/health`);
    expect(res.status).toBe(200);
    expect((await res.json()).data.status).toBe("ok");
  });

  it("answers an unknown route with a JSON 404", async () => {
    const res = await fetch(`${base}/nope`);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ success: false, code: "NOT_FOUND" });
  });

  it("answers a malformed JSON body with a 400", async () => {
    const res = await fetch(`${base}/health`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{bad",
    });
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("BAD_JSON");
  });
});
