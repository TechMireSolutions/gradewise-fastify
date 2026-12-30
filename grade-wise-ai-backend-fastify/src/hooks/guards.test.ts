import { expect, it } from "vitest";
import { requireStudent } from "./guards.js";

it("returns a separate list per route, because rate limiting appends to it", () => {
  const first = requireStudent();
  first.push(async () => {});
  expect(requireStudent()).toHaveLength(2);
});
