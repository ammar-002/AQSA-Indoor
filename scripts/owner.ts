import bcrypt from "bcryptjs";
import { db, locked, check } from "../lib/db";
import { login, password } from "../lib/input";
async function main() {
  const user = login.parse(process.env.OWNER_LOGIN);
  const digest = await bcrypt.hash(
    password.parse(process.env.OWNER_PASSWORD),
    12,
  );
  await locked(async (tx) => {
    check(!(await tx.staff.count()), "already initialized");
    await tx.staff.create({
      data: { login: user, password: digest, owner: true },
    });
  });
}
main()
  .catch(() => {
    console.error(
      "Owner creation failed. Check credentials, database and existing staff.",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
