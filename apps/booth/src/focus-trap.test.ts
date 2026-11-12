import { describe, expect, it } from "vitest";
import { listIndex, trapTarget } from "./focus-trap";

describe("trapTarget", () => {
  it("wraps forward from the last element to the first", () => {
    expect(trapTarget(3, 2, false)).toBe(0);
  });
  it("wraps backward from the first element to the last", () => {
    expect(trapTarget(3, 0, true)).toBe(2);
  });
  it("lets the browser move inside the dialog", () => {
    expect(trapTarget(3, 1, false)).toBeNull();
    expect(trapTarget(3, 1, true)).toBeNull();
  });
  it("pulls focus in when it is outside the dialog", () => {
    expect(trapTarget(3, -1, false)).toBe(0);
    expect(trapTarget(3, -1, true)).toBe(2);
  });
  it("keeps focus put when nothing is focusable", () => {
    expect(trapTarget(0, -1, false)).toBe(-1);
  });
});

describe("listIndex", () => {
  it("clamps at both ends and supports Home and End", () => {
    expect(listIndex("ArrowDown", 2, 3)).toBe(2);
    expect(listIndex("ArrowUp", 0, 3)).toBe(0);
    expect(listIndex("Home", 2, 3)).toBe(0);
    expect(listIndex("End", 0, 3)).toBe(2);
    expect(listIndex("x", 1, 3)).toBe(1);
    expect(listIndex("ArrowDown", 0, 0)).toBe(-1);
  });
});
