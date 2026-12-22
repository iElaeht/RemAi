import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSession();

  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { createdAt: true },
  });

  return NextResponse.json({
    authenticated: true,
    id: session.id,
    email: session.email,
    username: session.username,
    role: session.role,
    isEmailVerified: session.isEmailVerified,
    createdAt: user?.createdAt ? user.createdAt.toISOString() : null,
  });
}