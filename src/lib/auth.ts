import { compare } from "bcryptjs";
import { createHash } from "node:crypto";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const credentialsSchema = z.object({
  login: z.string().trim().min(1),
  password: z.string().optional(),
  otp: z.string().regex(/^\d{6}$/).optional(),
  accountType: z.enum(["customer", "vendor", "admin"]).optional(),
});

function normalizeMobile(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 12 && digits.startsWith("91")
    ? digits.slice(2)
    : digits;
}

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        login: { label: "Mobile or email", type: "text" },
        password: { label: "Password", type: "password" },
        otp: { label: "One-time code", type: "text" },
        accountType: { label: "Account type", type: "text" },
      },
      async authorize(rawCredentials) {
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        const { login, password, otp, accountType } = parsed.data;
        const normalizedLogin = login.toLowerCase();
        const mobile = normalizeMobile(login);
        const rateLimitKey = mobile.length === 10 ? mobile : normalizedLogin;
        const keyHash = createHash("sha256")
          .update(rateLimitKey)
          .digest("hex");
        const attemptsSince = new Date(Date.now() - 15 * 60_000);
        const recentFailures = await prisma.authAttempt.count({
          where: {
            keyHash,
            succeeded: false,
            createdAt: { gt: attemptsSince },
          },
        });
        if (recentFailures >= 10) return null;

        const recordFailure = async () => {
          await prisma.authAttempt.create({ data: { keyHash } });
          return null;
        };
        const user = await prisma.user.findFirst({
          where: {
            status: "ACTIVE",
            OR: [
              { email: normalizedLogin },
              ...(mobile.length === 10 ? [{ mobile }] : []),
            ],
          },
        });

        if (!user || !accountMatches(user.role, accountType)) {
          return recordFailure();
        }

        if (otp) {
          if (!user.mobile || user.mobile !== mobile) return recordFailure();
          const challenge = await prisma.otpChallenge.findFirst({
            where: {
              mobile,
              consumedAt: null,
              expiresAt: { gt: new Date() },
              attempts: { lt: 5 },
            },
            orderBy: { createdAt: "desc" },
          });
          if (!challenge) return recordFailure();

          const valid = await compare(otp, challenge.codeHash);
          if (!valid) {
            await prisma.otpChallenge.updateMany({
              where: {
                id: challenge.id,
                consumedAt: null,
                attempts: challenge.attempts,
              },
              data: { attempts: { increment: 1 } },
            });
            return recordFailure();
          }

          const consumed = await prisma.otpChallenge.updateMany({
            where: {
              id: challenge.id,
              consumedAt: null,
              attempts: { lt: 5 },
              expiresAt: { gt: new Date() },
            },
            data: { consumedAt: new Date() },
          });
          if (consumed.count !== 1) return recordFailure();
        } else {
          if (!password || !user.passwordHash) return recordFailure();
          const valid = await compare(password, user.passwordHash);
          if (!valid) return recordFailure();
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
};

function accountMatches(
  role: "CUSTOMER" | "VENDOR" | "ADMIN",
  accountType?: "customer" | "vendor" | "admin",
) {
  if (accountType === "admin") return role === "ADMIN";
  if (accountType === "vendor") return role === "VENDOR";
  return role === "CUSTOMER";
}
