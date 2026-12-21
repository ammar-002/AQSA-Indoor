const { execFileSync } = require("node:child_process");
const { dirname, join } = require("node:path");
const revision = require("./revision.cjs");

// Capture source identity once before Prisma and Next generate build files.
const id = revision(process.cwd(), (path, checkpoint) => {
  console.log("Release input", path, checkpoint);
});
console.log("Building release", id);
const prisma = join(
  dirname(require.resolve("prisma/package.json")),
  require("prisma/package.json").bin.prisma,
);
execFileSync(process.execPath, [prisma, "generate"], {
  stdio: "inherit",
});
execFileSync(
  process.execPath,
  [require.resolve("next/dist/bin/next"), "build", "--webpack"],
  {
    stdio: "inherit",
    env: { ...process.env, INDOOR_BUILD_REVISION: id },
  },
);
