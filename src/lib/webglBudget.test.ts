import { afterEach, describe, expect, it } from "vitest";
import {
  dropWebgl,
  MAX_WEBGL_TERMINALS,
  touchWebgl,
  type WebglOwner,
} from "./webglBudget";

const made: WebglOwner[] = [];
function owner(visible = false) {
  const o = {
    visible,
    released: 0,
    isVisible: () => o.visible,
    release: () => {
      o.released++;
    },
  };
  made.push(o);
  return o;
}
afterEach(() => made.splice(0).forEach(dropWebgl));

describe("webglBudget", () => {
  it("evicts the least recently shown terminal", () => {
    const os = Array.from({ length: MAX_WEBGL_TERMINALS }, () => owner());
    os.forEach(touchWebgl);
    touchWebgl(os[0]!); // shown again: os[1] is now the oldest
    touchWebgl(owner());
    expect(os.map((o) => o.released)).toEqual([0, 1, 0, 0]);
  });

  it("never evicts a visible terminal", () => {
    const os = Array.from({ length: MAX_WEBGL_TERMINALS + 1 }, () => owner(true));
    os.forEach(touchWebgl);
    expect(os.every((o) => o.released === 0)).toBe(true);
  });

  it("does not count a terminal that gave up WebGL", () => {
    const os = Array.from({ length: MAX_WEBGL_TERMINALS }, () => owner());
    os.forEach(touchWebgl);
    dropWebgl(os[2]!);
    touchWebgl(owner());
    expect(os.every((o) => o.released === 0)).toBe(true);
  });
});
