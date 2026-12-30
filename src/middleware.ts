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

const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://i.ytimg.com https://img.youtube.com https://profile.ru.ac.bd",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co https://generativelanguage.googleapis.com",
  "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com",
  "media-src 'self' blob: data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

function applySecurityHeaders(res: NextResponse) {
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "geolocation=(), microphone=(), camera=(self)");
  res.headers.set("Content-Security-Policy", CSP_HEADER);
  if (process.env.NODE_ENV === "production") {
    res.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains; preload"
    );
  }
  return res;
}

function homeForRole(role?: string) {
  if (role === "CR") return "/dashboard/cr";
  if (role === "STUDENT") return "/dashboard/student";
  return "/dashboard";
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
    return applySecurityHeaders(
      NextResponse.redirect(new URL(homeForRole(session.role), request.url))
    );
  }

  if (pathname.startsWith("/dashboard")) {
    if (!session?.userId) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL("/login", request.url))
      );
    }

    if (pathname.startsWith("/dashboard/admin") && session.role !== "ADMIN") {
      return applySecurityHeaders(
        NextResponse.redirect(new URL(homeForRole(session.role), request.url))
      );
    }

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
        pathname.startsWith("/dashboard/student") ||
        teacherOnlyPrefixes.some((p) => pathname.startsWith(p)))
    ) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL("/dashboard/cr", request.url))
      );
    }

    if (
      session.role === "STUDENT" &&
      (pathname === "/dashboard" ||
        pathname === "/dashboard/" ||
        pathname.startsWith("/dashboard/cr") ||
        pathname.startsWith("/dashboard/messages") ||
        teacherOnlyPrefixes.some((p) => pathname.startsWith(p)))
    ) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL("/dashboard/student", request.url))
      );
    }
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
