import { describe, expect, it } from "vitest";
import { snapWeight, stepWeight } from "../weights";

describe("%5 adımlı ağırlıklar", () => {
  it("hedef %5'in katına yuvarlanır", () => {
    expect(snapWeight(24, 0)).toBe(25);
    expect(snapWeight(22, 0)).toBe(20);
    expect(snapWeight(45, 30)).toBe(45);
  });

  it("üst sınır kalan alanın altındaki ilk %5 katı", () => {
    expect(snapWeight(100, 62.2)).toBe(35);
    expect(snapWeight(50, 100)).toBe(0);
    expect(snapWeight(-5, 0)).toBe(0);
  });

  it("+/− bir sonraki/önceki kata gider; kaymış ağırlık en yakın kata atlar", () => {
    expect(stepWeight(62.2, 1)).toBe(65);
    expect(stepWeight(62.2, -1)).toBe(60);
    expect(stepWeight(25, 1)).toBe(30);
    expect(stepWeight(25, -1)).toBe(20);
    expect(stepWeight(0, -1)).toBe(-5); // snapWeight bunu 0'a çeker
    expect(snapWeight(stepWeight(0, -1), 0)).toBe(0);
  });
});
