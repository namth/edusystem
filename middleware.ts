import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyJwtToken } from "@/lib/jwt";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get("auth_token")?.value;

  let userRole: string | null = null;
  if (token) {
    // Cryptographically verify HS256 signature using Edge-compatible Web Crypto API
    const payload = await verifyJwtToken(token);
    userRole = payload?.role || null;
  }

  // 1. Guard Admin Routes
  if (pathname.startsWith("/admin")) {
    if (!userRole || userRole !== "ADMIN") {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("from", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 2. Guard Teacher Routes (excluding public /teacher/login)
  if (pathname.startsWith("/teacher")) {
    if (pathname === "/teacher/login") {
      // If already logged in as teacher, redirect to teacher tests/dashboard
      if (userRole === "TEACHER" || userRole === "ADMIN") {
        return NextResponse.redirect(new URL("/teacher/tests", req.url));
      }
      return NextResponse.next();
    }

    if (!userRole || (userRole !== "TEACHER" && userRole !== "ADMIN")) {
      const loginUrl = new URL("/teacher/login", req.url);
      loginUrl.searchParams.set("from", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 3. Guard Student Routes (excluding public /student/landing)
  if (pathname.startsWith("/student")) {
    if (pathname === "/student/landing") {
      return NextResponse.next();
    }

    if (!userRole) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("from", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/teacher/:path*", "/student/:path*"],
};
