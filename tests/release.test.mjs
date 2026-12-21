import test from "node:test";
import {
  mkdtempSync,
  cpSync,
  rmSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { approved } from "../scripts/approve-release.mjs";

test("production requires the owner to dispatch the exact main revision", () => {
  const valid = {
    GITHUB_EVENT_NAME: "workflow_dispatch",
    GITHUB_REF: "refs/heads/main",
    GITHUB_REPOSITORY_OWNER: "owner",
    GITHUB_ACTOR: "owner",
    GITHUB_TRIGGERING_ACTOR: "owner",
    GITHUB_SHA: "a".repeat(40),
    APPROVED_COMMIT: "a".repeat(40),
  };
  assert.equal(approved(valid), true);
  for (const change of [
    { GITHUB_EVENT_NAME: "push" },
    { GITHUB_REF: "refs/heads/feature" },
    { GITHUB_ACTOR: "contributor" },
    { GITHUB_TRIGGERING_ACTOR: "contributor" },
    { APPROVED_COMMIT: "" },
    { APPROVED_COMMIT: "b".repeat(40) },
    { GITHUB_SHA: "abc", APPROVED_COMMIT: "abc" },
  ]) {
    assert.equal(approved({ ...valid, ...change }), false);
  }
});
import assert from "node:assert/strict";
import { healthUrl, verify } from "../scripts/check-release.mjs";
import revision from "../scripts/revision.cjs";

test("Next entry point delegates all application settings to the hashed module", () => {
  assert.equal(
    readFileSync("next.config.ts", "utf8").replaceAll("\r\n", "\n").trim(),
    `import type { NextConfig } from "next";
import settings from "./scripts/next-settings.ts";

const config: NextConfig = { ...settings };
export default config;`,
  );
  assert.ok(revision.inputs.includes("scripts/next-settings.ts"));
});

test("release ID ignores checkout line endings but detects source and binary changes", (t) => {
  const root = mkdtempSync(join(tmpdir(), "indoor-release-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const path of revision.inputs) {
    cpSync(path, join(root, path), { recursive: true });
  }
  const source = join(root, "auth.ts");
  const text = readFileSync(source, "utf8").replaceAll("\r\n", "\n");
  const expected = revision();
  writeFileSync(source, text.replaceAll("\n", "\r\n"));
  assert.equal(revision(root), expected);
  writeFileSync(source, text + "// changed");
  assert.notEqual(revision(root), expected);
  writeFileSync(source, text);
  const asset = join(root, "public", "aqsa-192.png");
  writeFileSync(asset, Buffer.from([13, 10]));
  const first = revision(root);
  writeFileSync(asset, Buffer.from([10]));
  assert.notEqual(revision(root), first);
});

test("only a bare HTTPS origin or the CI test app can be checked", () => {
  for (const value of [
    "http://example.org",
    "https://user@example.org",
    "https://example.org/?a=1",
    "https://example.org/path",
    "",
  ])
    assert.throws(() => healthUrl(value));
  assert.equal(healthUrl("https://example.org").pathname, "/api/health");
});
test("release requires matching code, status and database readiness", async () => {
  const sha = revision();
  assert.match(sha, /^[0-9a-f]{64}$/);
  const probe = (fn) => verify("http://localhost:3000", sha, 1, fn);
  await probe(async (_, opts) => {
    assert.equal(opts.redirect, "error");
    return Response.json({ status: "ok", revision: sha });
  });
  for (const fail of [
    async () => Response.json({ status: "ok", revision: "old" }),
    async () => Response.json({ status: "unavailable", revision: sha }),
    async () => Response.json({ status: "ok", revision: sha }, { status: 503 }),
    async () => new Response("bad response"),
    async () => {
      throw Error("offline");
    },
  ])
    await assert.rejects(probe(fail), /not healthy/);
});
