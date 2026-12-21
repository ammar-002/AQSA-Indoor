import { pathToFileURL } from "node:url";

export function approved(env) {
  return (
    env.GITHUB_EVENT_NAME === "workflow_dispatch" &&
    env.GITHUB_REF === "refs/heads/main" &&
    Boolean(env.GITHUB_REPOSITORY_OWNER) &&
    env.GITHUB_ACTOR === env.GITHUB_REPOSITORY_OWNER &&
    env.GITHUB_TRIGGERING_ACTOR === env.GITHUB_REPOSITORY_OWNER &&
    /^[a-f0-9]{40}$/.test(env.GITHUB_SHA) &&
    env.APPROVED_COMMIT === env.GITHUB_SHA
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (!approved(process.env)) {
    console.error(
      "The repository owner must manually approve the full main commit SHA.",
    );
    process.exitCode = 1;
  }
}
