import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const AUTH_COOKIE_NAME = "deptsync_ru_session";

function getJwtSecret() {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET environment variable is required in production");
    }
    return new TextEncoder().encode("deptsync-ru-local-dev-only-jwt-secret");
  }
  return new TextEncoder().encode(secret);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;

  let session: { userId?: string; role?: string } | null = null;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, getJwtSecret());
      session = {
        userId: payload.userId as string,
        role: payload.role as string,
      };
    } catch {
      session = null;
    }
  }

  const isAuthPage =
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/forgot-password";

  if (isAuthPage && session?.userId) {
    const dest = session.role === "CR" ? "/dashboard/cr" : "/dashboard";
    return NextResponse.redirect(new URL(dest, request.url));
  }

  if (pathname.startsWith("/dashboard")) {
    if (!session?.userId) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    // Role-based route guards
    if (pathname.startsWith("/dashboard/admin") && session.role !== "ADMIN") {
      return NextResponse.redirect(
        new URL(session.role === "CR" ? "/dashboard/cr" : "/dashboard", request.url)
      );
    }

    // CRs accessing root teacher dashboard or teacher-only workspaces get routed to their dedicated CR portal
    const teacherOnlyPrefixes = [
      "/dashboard/attendance",
      "/dashboard/assessments",
      "/dashboard/duties",
      "/dashboard/import",
      "/dashboard/teachers",
    ];
    if (
      session.role === "CR" &&
      (pathname === "/dashboard" ||
        pathname === "/dashboard/" ||
        teacherOnlyPrefixes.some((p) => pathname.startsWith(p)))
    ) {
      return NextResponse.redirect(new URL("/dashboard/cr", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/login",
    "/register",
    "/forgot-password",
  ],
};
