import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clampPage,
  getVisiblePageNumbers,
  paginateItems,
} from "../utils/pagination.ts";

test("clampPage bounds invalid, zero, negative, and overflow values", () => {
  assert.equal(clampPage(0, 5), 1);
  assert.equal(clampPage(-3, 5), 1);
  assert.equal(clampPage(3, 5), 3);
  assert.equal(clampPage(99, 5), 5);
  assert.equal(clampPage(2, 0), 1);
  assert.equal(clampPage(Number.NaN, 4), 1);
});

test("paginateItems handles empty lists cleanly", () => {
  const res = paginateItems([], 3, 10);
  assert.deepEqual(res.pageItems, []);
  assert.equal(res.safePage, 1);
  assert.equal(res.totalPages, 1);
  assert.equal(res.totalItems, 0);
  assert.equal(res.startIndex, 0);
  assert.equal(res.endIndex, 0);
});

test("paginateItems handles single, middle, and partial last pages", () => {
  const items = Array.from({ length: 23 }, (_, i) => i + 1);

  const p1 = paginateItems(items, 1, 10);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.safePage, 1);
  assert.equal(p1.startIndex, 1);
  assert.equal(p1.endIndex, 10);
  assert.deepEqual(p1.pageItems, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

  const p2 = paginateItems(items, 2, 10);
  assert.equal(p2.startIndex, 11);
  assert.equal(p2.endIndex, 20);
  assert.deepEqual(p2.pageItems, [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);

  const p3 = paginateItems(items, 3, 10);
  assert.equal(p3.startIndex, 21);
  assert.equal(p3.endIndex, 23);
  assert.deepEqual(p3.pageItems, [21, 22, 23]);
});

test("paginateItems clamps out-of-range page and falls back on invalid pageSize", () => {
  const items = [1, 2, 3, 4, 5];
  const overflow = paginateItems(items, 10, 2);
  assert.equal(overflow.safePage, 3);
  assert.deepEqual(overflow.pageItems, [5]);

  const badSize = paginateItems(items, 1, 0);
  assert.equal(badSize.pageSize, 10);
  assert.equal(badSize.totalPages, 1);
  assert.deepEqual(badSize.pageItems, items);
});

test("getVisiblePageNumbers handles small counts and ellipsis placement with no duplicates", () => {
  assert.deepEqual(getVisiblePageNumbers(1, 5, 7), [1, 2, 3, 4, 5]);
  assert.deepEqual(getVisiblePageNumbers(4, 7, 7), [1, 2, 3, 4, 5, 6, 7]);

  const start = getVisiblePageNumbers(1, 12, 7);
  assert.equal(start[0], 1);
  assert.equal(start[start.length - 1], 12);
  assert.ok(start.includes("ellipsis"));

  const middle = getVisiblePageNumbers(6, 12, 7);
  assert.equal(middle[0], 1);
  assert.equal(middle[middle.length - 1], 12);
  assert.equal(middle.filter((x) => x === "ellipsis").length, 2);

  const end = getVisiblePageNumbers(12, 12, 7);
  assert.equal(end[0], 1);
  assert.equal(end[end.length - 1], 12);
  assert.ok(end.includes("ellipsis"));

  for (const seq of [start, middle, end]) {
    const nums = seq.filter((x): x is number => typeof x === "number");
    assert.equal(new Set(nums).size, nums.length);
  }
});
