import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import type { Principal } from "./admin";
import { check, db, hash, limited, locked } from "./db";
import { password } from "./input";

const credentials = z.strictObject({
  currentPassword: password,
  newPassword: password,
});

export async function changePassword(actor: Principal, input: unknown) {
  const { currentPassword, newPassword } = credentials.parse(input);
  check(newPassword.trim().length >= 12, "passwordLength", 400);
  check(currentPassword !== newPassword, "samePassword", 400);
  const where = { id: actor.id, version: actor.version, active: true };
  const account = await db.staff.findFirst({
    where,
    select: { password: true },
  });
  check(account, "login", 401);
  await limited("password/" + actor.id, 6);
  check(
    await bcrypt.compare(currentPassword, account.password),
    "wrongPassword",
    400,
  );
  // Keep expensive hashing outside the venue lock. Recheck the session at commit.
  const digest = await bcrypt.hash(newPassword, 12);
  await locked(async (tx) => {
    const updated = await tx.staff.updateMany({
      where,
      data: { password: digest, version: { increment: 1 } },
    });
    check(updated.count === 1, "login", 401);
    const key = randomUUID();
    await tx.audit.create({
      data: {
        key,
        action: "passwordChanged",
        actor: actor.id,
        target: actor.id,
        fingerprint: hash(key),
        changes: { sessionsRevoked: true },
      },
    });
  });
}
