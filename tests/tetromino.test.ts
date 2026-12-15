import { describe, expect, test } from "bun:test";
import { ALL_TETROMINOES, SevenBagGenerator } from "../src/tetromino";

describe("SevenBagGenerator Unbiased Randomizer", () => {
  test("yields exact permutations of all 7 standard tetrominoes per bag", () => {
    let seed = 1337;
    const rng = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const gen = new SevenBagGenerator(rng);

    for (let bagIndex = 0; bagIndex < 5; bagIndex++) {
      const seen = new Set<string>();
      for (let i = 0; i < 7; i++) {
        seen.add(gen.next());
      }
      expect(seen.size).toBe(7);
      for (const piece of ALL_TETROMINOES) {
        expect(seen.has(piece)).toBe(true);
      }
    }
  });
});
