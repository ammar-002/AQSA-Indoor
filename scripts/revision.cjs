const { createHash } = require("node:crypto");
const { readFileSync, readdirSync, statSync } = require("node:fs");
const { join } = require("node:path");

const inputs = Object.freeze([
  "app",
  "lib",
  "public",
  "prisma",
  "auth.ts",
  // Hostinger rewrites the entry point. CI enforces its forwarding-only shape.
  "scripts/next-settings.ts",
  "postcss.config.mjs",
  "tsconfig.json",
  "package.json",
  "package-lock.json",
  "scripts/revision.cjs",
  "scripts/build.cjs",
]);
// Hash only deployment inputs. Hostinger builds may have no .git directory.
function revision(root = process.cwd(), report) {
  const digest = createHash("sha256");
  function add(path) {
    const file = join(root, path);
    if (statSync(file).isDirectory()) {
      for (const name of readdirSync(file).sort()) add(path + "/" + name);
      return;
    }
    // Windows archives and Linux checkouts can represent newlines differently.
    const data =
      /\.(?:tsx?|[cm]?js|json|css|svg|html|prisma|sql|toml|webmanifest)$/.test(
        path,
      )
        ? Buffer.from(readFileSync(file, "utf8").replaceAll("\r\n", "\n"))
        : readFileSync(file);
    digest.update(JSON.stringify([path, data.length])).update(data);
  }
  for (const path of inputs) {
    add(path);
    // A rolling checkpoint identifies where two builders first diverge.
    report?.(path, digest.copy().digest("hex").slice(0, 16));
  }
  return digest.digest("hex");
}
module.exports = revision;
module.exports.inputs = inputs;
if (require.main === module) console.log(revision());
