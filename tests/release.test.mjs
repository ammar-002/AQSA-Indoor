import test from "node:test";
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
