// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import { resolve } from "path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchLesson, unpack } from "./read";

const ROOT = resolve(__dirname, "../../../..");
const LESSON = resolve(ROOT, "public/lesson");

afterEach(() => vi.unstubAllGlobals());

describe("lesson data", () => {
  it("undoes the byte split, the differences and the mirror planes", () => {
    // 1, 2, 3 | 3, 2, 1 with the sign bit flipped in the second half.
    const values = new Uint16Array([1, 1, 1]);
    const bytes = new Uint8Array([1, 1, 1, 0, 0, 0]);
    expect(values).toHaveLength(3);
    const out = unpack({ size: 12, parts: [{ t: "u2", shape: [6], lag: 1, mirror: [[0, -1]] }] }, bytes);
    expect([...new Uint16Array(out)]).toEqual([1, 2, 3, 0x8003, 0x8002, 0x8001]);
  });

  it("does not repeat the middle plane of an odd axis", () => {
    const out = unpack(
      { size: 6, parts: [{ t: "u2", shape: [3], lag: 0, mirror: [[0, 1]] }] },
      new Uint8Array([7, 9, 0, 0]),
    );
    expect([...new Uint16Array(out)]).toEqual([7, 9, 7]);
  });

  const lessons = existsSync(LESSON) ? readdirSync(LESSON).filter((id) => id !== "overview" && statSync(resolve(LESSON, id)).isDirectory()) : [];

  it.each(lessons)("%s reads under 5 MB and unpacks to the size its header gives", async (id) => {
    const dir = resolve(LESSON, id);
    const files = readdirSync(dir).filter((name) => !name.endsWith(".webp"));
    const total = files.reduce((sum, file) => sum + statSync(resolve(dir, file)).size, 0);
    expect(total).toBeLessThan(5e6);

    vi.stubGlobal("fetch", async (url: string) => new Response(readFileSync(resolve(dir, url))));
    for (const file of files.filter((name) => name.endsWith(".pack"))) {
      const packed = readFileSync(resolve(dir, file));
      const { size } = JSON.parse(packed.subarray(4, 4 + packed.readUInt32LE(0)).toString());
      const response = await fetchLesson(file.replace(".pack", ".bin"));
      expect(response.ok).toBe(true); // The kit asks before it reads.
      const data = await response.arrayBuffer();
      expect(data.byteLength, file).toBe(size);
    }
  });

  // A reader gets the four first pictures in one theme and one size, then the data drawn over them.
  const overview = resolve(LESSON, "overview");
  it.runIf(existsSync(overview))("the overview reads under 1 MB in every theme and size", () => {
    const weigh = (name: string) => statSync(resolve(overview, name)).size;
    for (const mode of ["light", "dark"]) for (const size of [480, 720]) {
      const pictures = ["dft", "mlff", "md", "meso"].map((id) => weigh(`${id}-${mode}-${size}.avif`));
      expect(pictures.reduce((sum, bytes) => sum + bytes, weigh("live.pack"))).toBeLessThan(1e6);
    }
  });
});
