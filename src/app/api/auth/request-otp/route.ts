import { randomInt } from "node:crypto";
import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const requestSchema = z.object({
  mobile: z.string().trim().regex(/^(?:\+?91[\s-]?)?[6-9]\d{9}$/),
});

function normalizeMobile(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 12 && digits.startsWith("91")
    ? digits.slice(2)
    : digits;
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { errorCode: "INVALID_MOBILE" },
      { status: 400 },
    );
  }

  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { errorCode: "OTP_NOT_CONFIGURED" },
      { status: 503 },
    );
  }

  const mobile = normalizeMobile(parsed.data.mobile);
  const now = new Date();
  const recent = await prisma.otpChallenge.findFirst({
    where: {
      mobile,
      createdAt: { gt: new Date(now.getTime() - 60_000) },
    },
    select: { id: true },
  });
  if (recent) {
    return NextResponse.json(
      { errorCode: "WAIT_BEFORE_RETRY" },
      { status: 429 },
    );
  }

  const lastHourCount = await prisma.otpChallenge.count({
    where: {
      mobile,
      createdAt: { gt: new Date(now.getTime() - 60 * 60_000) },
    },
  });
  if (lastHourCount >= 5) {
    return NextResponse.json(
      { errorCode: "RATE_LIMITED" },
      { status: 429 },
    );
  }

  const account = await prisma.user.findUnique({
    where: { mobile },
    select: { id: true },
  });
  if (!account) {
    return NextResponse.json(
      { message: "If an account exists, a code has been sent." },
      { status: 202 },
    );
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await prisma.otpChallenge.create({
    data: {
      mobile,
      codeHash: await hash(code, 12),
      expiresAt: new Date(now.getTime() + 5 * 60_000),
    },
  });

  return NextResponse.json({
    message: "Development code created.",
    debugOtp: code,
  });
}
