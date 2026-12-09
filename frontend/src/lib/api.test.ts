import { api } from "./api";

afterEach(() => jest.restoreAllMocks());

test("explains when the API can't be reached", async () => {
  jest.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("fetch failed"));
  await expect(api.options()).rejects.toThrow(/Can't reach the pricing API/);
});

test("rejects a response that doesn't match the schema", async () => {
  jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ client_types: "nope" })));
  await expect(api.options()).rejects.toThrow();
});
