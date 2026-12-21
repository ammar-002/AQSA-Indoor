import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import revision from "./revision.cjs";

export function healthUrl(origin) {
  const url = new URL(origin);
  if (
    url.origin !== origin ||
    !(
      url.protocol === "https:" ||
      ["http://localhost:3000", "http://localhost:3001"].includes(origin)
    )
  )
    throw Error("Expected a bare HTTPS origin");
  return new URL("/api/health", url);
}

export async function verify(origin, expected, attempts, request = fetch) {
  const url = healthUrl(origin);
  for (let n = 0; n < attempts; n++) {
    if (n) await sleep(10000);
    try {
      const response = await request(url, {
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (response.status !== 200) continue;
      const result = await response.json();
      if (result.status === "ok" && result.revision === expected) return;
    } catch {
      // A restart may interrupt the connection. Do not log response bodies.
    }
  }
  throw Error(
    "Expected release is not healthy. Inspect build and database logs.",
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await verify(
    process.argv[2],
    revision(),
    process.argv[3] === "wait" ? 60 : 1,
  );
  console.log("Verified deployment and database connectivity");
}
