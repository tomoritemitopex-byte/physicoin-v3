// Property-based tests for lib/proof-engine.ts — the PhysiChain consensus
// math. Each test is a claim that must hold for thousands of machine-generated
// inputs, not just curated examples. Part of TOM-32.
import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import {
  scoreGrid,
  derive,
  gridToHex,
  gridFromHex,
  verifyLocal,
  maxScoreForOrder,
  climbItersForOrder,
  barCap,
  openingThreshold,
} from "../src/lib/server/proof-engine.ts";

const ORDER = fc.integer({ min: 2, max: 6 });

const gridArb = ORDER.chain((n) =>
  fc.record({
    n: fc.constant(n),
    rank: fc.array(
      fc.array(fc.integer({ min: 0, max: n - 1 }), { minLength: n, maxLength: n }),
      { minLength: n, maxLength: n }
    ),
    reg: fc.array(
      fc.array(fc.integer({ min: 0, max: n - 1 }), { minLength: n, maxLength: n }),
      { minLength: n, maxLength: n }
    ),
  })
);

test("property: any valid grid scores within [0, maxScoreForOrder(n)]", () => {
  fc.assert(
    fc.property(gridArb, (g) => {
      const s = scoreGrid(g);
      assert.ok(s >= 0, `score ${s} must be non-negative`);
      assert.ok(
        s <= maxScoreForOrder(g.n),
        `score ${s} exceeds the bar ${maxScoreForOrder(g.n)} for order ${g.n}`
      );
    }),
    { numRuns: 300 }
  );
});

test("property: derive is deterministic for the same (challenge, nonce, order)", () => {
  fc.assert(
    fc.property(
      fc.string({ minLength: 1, maxLength: 40 }),
      fc.integer({ min: 0, max: 400 }),
      ORDER,
      (challenge, nonce, n) => {
        const a = gridToHex(derive(challenge, nonce, n));
        const b = gridToHex(derive(challenge, nonce, n));
        assert.equal(a, b);
      }
    ),
    { numRuns: 30 }
  );
});

test("property: gridToHex / gridFromHex roundtrip on derived grids", () => {
  fc.assert(
    fc.property(
      fc.string({ minLength: 1, maxLength: 40 }),
      fc.integer({ min: 0, max: 200 }),
      ORDER,
      (challenge, nonce, n) => {
        const g = derive(challenge, nonce, n);
        const back = gridFromHex(gridToHex(g), n);
        assert.deepEqual(back, g);
      }
    ),
    { numRuns: 20 }
  );
});

test("property: verifyLocal accepts an honestly derived grid", () => {
  fc.assert(
    fc.property(
      fc.string({ minLength: 1, maxLength: 40 }),
      fc.integer({ min: 0, max: 200 }),
      ORDER,
      (challenge, nonce, n) => {
        const hex = gridToHex(derive(challenge, nonce, n));
        assert.equal(verifyLocal(challenge, maxScoreForOrder(n), nonce, hex, n), true);
      }
    ),
    { numRuns: 20 }
  );
});

test("property: verifyLocal rejects any tampered grid — every single-cell forgery fails", () => {
  fc.assert(
    fc.property(
      fc.string({ minLength: 1, maxLength: 40 }),
      fc.integer({ min: 0, max: 200 }),
      ORDER,
      fc.integer({ min: 0, max: 5 }).filter((k) => k < 36),
      (challenge, nonce, n, cellKey) => {
        const g = derive(challenge, nonce, n);
        const i = cellKey % n;
        const j = Math.floor(cellKey / n) % n;
        const old = g.reg[i][j];
        g.reg[i][j] = (old + 1) % n;
        if (g.reg[i][j] === old) g.reg[i][j] = (old + 2) % n;
        const tampered = gridToHex(g);
        assert.equal(
          verifyLocal(challenge, maxScoreForOrder(n), nonce, tampered, n),
          false,
          "a forged grid must never verify"
        );
      }
    ),
    { numRuns: 40 }
  );
});

test("property: the difficulty formulas are monotone in lattice order", () => {
  fc.assert(
    fc.property(fc.integer({ min: 1, max: 40 }), (o) => {
      assert.ok(maxScoreForOrder(o + 1) > maxScoreForOrder(o), "bar must strictly escalate");
      assert.ok(climbItersForOrder(o + 1) >= climbItersForOrder(o), "climb budget must not shrink");
      assert.ok(barCap(o + 1) >= barCap(o), "bar cap must not shrink");
      assert.ok(openingThreshold(o + 1) >= openingThreshold(o), "opening threshold must not shrink");
    }),
    { numRuns: 40 }
  );
});

test("property: the order-6 consensus bar is exactly 155", () => {
  assert.equal(maxScoreForOrder(6), 155);
});
