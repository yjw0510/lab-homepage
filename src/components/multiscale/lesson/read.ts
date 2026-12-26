/** Reads the lesson data. `public/lesson/<id>/*.pack` holds the scene files folded along their
 *  mirror planes, delta coded and gzipped; this gives a scene back the values it was written for.
 *  The writer is _workspace/2026-12-25-redesign/integration/pack.py. */

interface Part {
  t: "u1" | "u2" | "u4";
  shape: number[];
  /** Distance to the element each difference was taken from. 0 when the values are stored as is. */
  lag: number;
  /** Axes stored only up to their middle, with the sign the other half takes. */
  mirror?: [axis: number, sign: 1 | -1][];
}

const ARRAYS = { u1: Uint8Array, u2: Uint16Array, u4: Uint32Array };
const HALF_FLOAT_SIGN = 0x8000;

const product = (shape: number[]) => shape.reduce((a, b) => a * b, 1);

function unfold(half: Uint16Array, shape: number[], axis: number, full: number, sign: 1 | -1) {
  const stored = shape[axis];
  const inner = product(shape.slice(axis + 1));
  const outer = product(shape.slice(0, axis));
  const out = new Uint16Array(outer * full * inner);
  for (let o = 0; o < outer; o += 1) {
    for (let i = 0; i < full; i += 1) {
      const mirrored = i >= stored;
      const from = (o * stored + (mirrored ? full - 1 - i : i)) * inner;
      const to = (o * full + i) * inner;
      if (mirrored && sign < 0) for (let k = 0; k < inner; k += 1) out[to + k] = half[from + k] ^ HALF_FLOAT_SIGN;
      else out.set(half.subarray(from, from + inner), to);
    }
  }
  return out;
}

export function unpack({ size, parts }: { size: number; parts: Part[] }, body: Uint8Array): ArrayBuffer {
  const out = new Uint8Array(size);
  let read = 0;
  let write = 0;
  for (const { t, shape, lag, mirror = [] } of parts) {
    const stored = [...shape];
    for (const [axis] of mirror) stored[axis] = Math.ceil(shape[axis] / 2);
    const n = product(stored);
    let values: Uint8Array | Uint16Array | Uint32Array = new ARRAYS[t](n);
    // The bytes of an element are stored apart, lowest first.
    for (let byte = 0; byte < values.BYTES_PER_ELEMENT; byte += 1) {
      for (let i = 0; i < n; i += 1) values[i] |= body[read + i] << (8 * byte);
      read += n;
    }
    if (lag) for (let i = lag; i < n; i += 1) values[i] += values[i - lag];
    for (const [axis, sign] of [...mirror].reverse()) {
      values = unfold(values as Uint16Array, stored, axis, shape[axis], sign);
      stored[axis] = shape[axis];
    }
    out.set(new Uint8Array(values.buffer), write);
    write += values.byteLength;
  }
  return out.buffer;
}

async function unpackResponse(response: Response): Promise<ArrayBuffer> {
  const file = await response.arrayBuffer();
  const headLength = new DataView(file).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, headLength)));
  const stream = new Blob([new Uint8Array(file, 4 + headLength)]).stream().pipeThrough(new DecompressionStream("gzip"));
  return unpack(head, new Uint8Array(await new Response(stream).arrayBuffer()));
}

/** Stands in for `fetch` in the ported scenes: a request for `x.bin` reads `x.pack`. */
export async function fetchLesson(url: string): Promise<Pick<Response, "ok" | "status" | "arrayBuffer" | "json" | "text">> {
  const packed = url.endsWith(".bin");
  const response = await fetch(packed ? url.replace(/\.bin$/, ".pack") : url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  if (!packed) return response;
  const { ok, status } = response;
  return { ok, status, arrayBuffer: () => unpackResponse(response), json: () => response.json(), text: () => response.text() };
}
