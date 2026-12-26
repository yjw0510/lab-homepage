import { withBasePath } from "@/lib/basePath";

async function fetchOrThrow(path: string, label: string): Promise<Response> {
  const response = await fetch(withBasePath(path), { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Failed to load ${label}: ${response.status} ${response.statusText}`);
  }
  return response;
}

export async function fetchJsonOrThrow<T>(path: string, label: string): Promise<T> {
  return (await fetchOrThrow(path, label)).json() as Promise<T>;
}

export async function fetchBufferOrThrow(path: string, label: string): Promise<ArrayBuffer> {
  return (await fetchOrThrow(path, label)).arrayBuffer();
}
