import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { db, limited } from "./lib/db";
import { login, password } from "./lib/input";
export const { handlers, auth } = NextAuth({
  session: { strategy: "jwt", maxAge: 28800 },
  providers: [
    Credentials({
      credentials: { login: {}, password: { type: "password" } },
      async authorize(data) {
        const user = login.safeParse(data.login),
          pass = password.safeParse(data.password);
        if (!user.success || !pass.success) return null;
        await limited("login/" + user.data, 10);
        const row = await db.staff.findUnique({ where: { login: user.data } });
        if (!row?.active || !(await bcrypt.compare(pass.data, row.password)))
          return null;
        return { id: row.id, name: String(row.version) };
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      session.user.id = token.sub!;
      return session;
    },
  },
});
