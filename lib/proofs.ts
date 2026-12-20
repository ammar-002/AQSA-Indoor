import sharp from "sharp";
import { mkdir, writeFile, unlink, readFile } from "node:fs/promises";
import { join, isAbsolute } from "node:path";
import { db, locked, check, hash, limited } from "./db";
import { live } from "./reserve";
import { randomUUID } from "node:crypto";
function path(key: string) {
  const folder = process.env.PROOF_DIR;
  check(
    folder &&
      isAbsolute(folder) &&
      !/(^|[\\/])public([\\/]|$)/i.test(folder) &&
      /^[a-f0-9-]{36}$/.test(key),
    "storage",
    503,
  );
  return join(folder, key + ".webp");
}
export async function proofFile(id: string) {
  check(await db.proof.findUnique({ where: { id } }), "missing", 404);
  return readFile(path(id));
}
export async function attach(id: string, secret: string, request: Request) {
  const digest = hash(secret);
  const b = await db.booking.findFirst({ where: { id, digest } });
  check(b, "missing", 404);
  check(["held", "correction"].includes(live(b)));
  await limited("proof/" + id, 10);
  const max = 5 * 1024 * 1024;
  check(
    Number(request.headers.get("content-length")) <= max && request.body,
    "image",
    413,
  );
  const reader = request.body.getReader(),
    chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    check(size <= max, "image", 413);
    chunks.push(value);
  }
  const file = sharp(Buffer.concat(chunks), {
    limitInputPixels: 20000000,
    failOn: "error",
  });
  const info = await file.metadata().catch(() => null);
  check(
    info?.format &&
      ["jpeg", "png", "webp"].includes(info.format) &&
      !info.pages,
    "image",
    400,
  );
  const bytes = await file
    .rotate()
    .resize({
      width: 2400,
      height: 2400,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 85 })
    .toBuffer()
    .catch(() => null);
  check(bytes, "image", 400);
  const key = randomUUID(),
    location = path(key);
  await mkdir(process.env.PROOF_DIR!, { recursive: true, mode: 0o700 });
  await writeFile(location, bytes, { flag: "wx", mode: 0o600 });
  try {
    await locked(async (tx) => {
      const current = await tx.booking.findFirst({ where: { id, digest } });
      check(current && ["held", "correction"].includes(live(current)));
      await tx.booking.update({
        where: { id },
        data: { status: "review", reason: "", proofs: { create: { id: key } } },
      });
    });
  } catch (e) {
    await unlink(location).catch(() => console.error("Proof cleanup failed"));
    throw e;
  }
}
