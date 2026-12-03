import { calculateTotalPrice } from "./booking";

describe("calculateTotalPrice", () => {
  it("multiplies price by number of nights", () => {
    expect(calculateTotalPrice(100, 3)).toBe(300);
  });

  it("throws if nights is less than 1", () => {
    expect(() => calculateTotalPrice(100, 0)).toThrow();
  });
});
