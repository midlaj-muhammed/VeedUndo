import { test, expect } from "@playwright/test";
import { priceText, searchTerms, statusLabel, waNumber } from "../src/lib/format";

test("searchTerms strips query syntax", () => {
  expect(searchTerms("2bhk, (near) & bus")).toEqual(["2bhk", "near", "bus"]);
  expect(searchTerms("??? <-> !")).toEqual([]);
});

test("waNumber normalises Indian numbers", () => {
  expect(waNumber("+91 98765 43210")).toBe("919876543210");
  expect(waNumber("098765 43210")).toBe("919876543210");
  expect(waNumber("123")).toBeNull();
  expect(waNumber("+971 50 123 4567")).toBe("971501234567");
  expect(waNumber("00971 50 123 4567")).toBe("971501234567");
});

test("prices and status words", () => {
  expect(priceText({ listing_mode: "rent", price: null, rent_min: 7000, rent_max: 9000 })).toBe("₹7,000–9,000");
  expect(priceText({ listing_mode: "rent", price: null, rent_min: 12000, rent_max: 12000 })).toBe("₹12,000");
  expect(priceText({ listing_mode: "sell", price: 4500000, rent_min: 0, rent_max: 0 })).toBe("₹45,00,000");
  expect(statusLabel({ status: "rented", listing_mode: "sell" })).toBe("Sold");
  expect(statusLabel({ status: "rented", listing_mode: "rent" })).toBe("Rented");
});
