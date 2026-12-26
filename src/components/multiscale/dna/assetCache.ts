import { withBasePath } from "@/lib/basePath";
import { decodeFloat32, decodeQuantizedUint16 } from "./binaryLoader";
import type { DNAAssetEntry } from "./types";

export const BASE = "/data/dna";

// Promises rather than values, so callers that ask at the same time share one request.
const jsonCache = new Map<string, Promise<unknown>>();
const binaryCache = new Map<string, Promise<ArrayBuffer>>();
/** Decoded once per page load: the trajectory is the largest asset and remounts are common. */
const decodedCache = new Map<string, Promise<Float32Array>>();

/** The meso camera, the asset loader and the deck under the scene read the same manifest. */
export function cachedJson<T>(url: string): Promise<T> {
  let p = jsonCache.get(url);
  if (!p) {
    const resolvedUrl = withBasePath(url);
    p = fetch(resolvedUrl).then((response) => {
      if (!response.ok) {
        throw new Error(`Failed to load ${resolvedUrl}: ${response.status} ${response.statusText}`);
      }
      return response.json();
    });
    jsonCache.set(url, p);
  }
  return p as Promise<T>;
}

export function cachedBinary(url: string): Promise<ArrayBuffer> {
  let p = binaryCache.get(url);
  if (!p) {
    const resolvedUrl = withBasePath(url);
    p = fetch(resolvedUrl).then((response) => {
      if (!response.ok) {
        throw new Error(`Failed to load ${resolvedUrl}: ${response.status} ${response.statusText}`);
      }
      return response.arrayBuffer();
    });
    binaryCache.set(url, p);
  }
  return p;
}

export function cachedAsset(entry: DNAAssetEntry): Promise<Float32Array> {
  let p = decodedCache.get(entry.path);
  if (!p) {
    p = cachedBinary(`${BASE}/${entry.path}`).then((buffer) =>
      entry.dtype === "uint16" && entry.quantization
        ? decodeQuantizedUint16(buffer, entry.quantization.offsetNm, entry.quantization.scaleNm)
        : decodeFloat32(buffer),
    );
    decodedCache.set(entry.path, p);
  }
  return p;
}
