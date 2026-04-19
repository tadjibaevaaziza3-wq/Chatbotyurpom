import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  trustHost: true,
  providers: [
    Credentials({
      name: "Admin",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(creds) {
        const email = String(creds?.email ?? "").toLowerCase();
        if (!email) return null;
        const [admin] = await db
          .select()
          .from(schema.admins)
          .where(eq(schema.admins.email, email));
        if (!admin) return null;
        // Password support is optional in MVP.
        // Replace this with a real hasher (argon2/bcrypt) before production.
        if (admin.passwordHash && creds?.password) {
          if (admin.passwordHash !== creds.password) return null;
        } else if (admin.passwordHash) {
          return null;
        }
        return {
          id: admin.id,
          email: admin.email,
          name: admin.name ?? admin.email,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user }) {
      if (!user.email) return false;
      const [admin] = await db
        .select()
        .from(schema.admins)
        .where(eq(schema.admins.email, user.email.toLowerCase()));
      return !!admin;
    },
    async jwt({ token }) {
      if (token.email) {
        const [admin] = await db
          .select()
          .from(schema.admins)
          .where(eq(schema.admins.email, String(token.email).toLowerCase()));
        if (admin) {
          token.role = admin.role;
          token.adminId = admin.id;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as unknown as { role?: string }).role =
          (token.role as string | undefined) ?? "admin";
        (session.user as unknown as { adminId?: string }).adminId =
          token.adminId as string | undefined;
      }
      return session;
    },
  },
  pages: { signIn: "/admin/sign-in" },
});
