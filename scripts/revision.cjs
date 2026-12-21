const { createHash } = require("node:crypto");
const { readFileSync, readdirSync, statSync } = require("node:fs");

// Hash only deployment inputs. Hostinger builds may have no .git directory.
function revision() {
  const digest = createHash("sha256");
  function add(path) {
    if (statSync(path).isDirectory()) {
      for (const name of readdirSync(path).sort()) add(path + "/" + name);
      return;
    }
    const data = readFileSync(path);
    digest.update(JSON.stringify([path, data.length])).update(data);
  }
  for (const path of [
    "app",
    "lib",
    "public",
    "prisma",
    "auth.ts",
    "next.config.ts",
    "postcss.config.mjs",
    "tsconfig.json",
    "package.json",
    "package-lock.json",
    "scripts/revision.cjs",
  ])
    add(path);
  return digest.digest("hex");
}
module.exports = revision;
if (require.main === module) console.log(revision());
