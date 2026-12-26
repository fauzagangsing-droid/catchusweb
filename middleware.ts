import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import {
  CUSTOMER_AUTH_COOKIE,
  SESSION_ONLY_COOKIE,
  customerCookieOptions,
  sessionAwareCookieOptions,
} from "@/lib/supabase/customer-cookie";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const backendUrl = process.env.BACKEND_URL?.trim();

/**
 * Continues the request, sending the API to the Rust service in `backend/`
 * when BACKEND_URL is set. This lives here instead of in next.config.js
 * rewrites because those drop the refreshed session cookies set below.
 */
function forward(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  if (backendUrl && pathname.startsWith("/api/")) {
    return NextResponse.rewrite(new URL(pathname + search, backendUrl), { request });
  }
  return NextResponse.next({ request });
}

function copySessionResponse(source: NextResponse, target: NextResponse) {
  source.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
  ["cache-control", "expires", "pragma"].forEach((header) => {
    const value = source.headers.get(header);
    if (value) target.headers.set(header, value);
  });
  return target;
}

export async function middleware(request: NextRequest) {
  if (!supabaseUrl || !supabaseAnonKey) return forward(request);

  let response = forward(request);
  const sessionOnly = request.cookies.get(SESSION_ONLY_COOKIE)?.value === "1";
  const supabase = createServerClient<Database, "public">(supabaseUrl, supabaseAnonKey, {
    cookieOptions: {
      ...customerCookieOptions,
      name: CUSTOMER_AUTH_COOKIE,
    },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = forward(request);
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(
            name,
            value,
            sessionAwareCookieOptions(options, sessionOnly)
          );
        });
        Object.entries(headers).forEach(([key, value]) => {
          response.headers.set(key, value);
        });
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  const pathname = request.nextUrl.pathname;

  if (pathname.startsWith("/account") && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return copySessionResponse(response, NextResponse.redirect(loginUrl));
  }

  if ((pathname === "/login" || pathname === "/register") && user) {
    return copySessionResponse(
      response,
      NextResponse.redirect(new URL("/", request.url))
    );
  }

  return response;
}

export const config = {
  // Vercel does not run the Edge runtime in a project with several services.
  runtime: "nodejs",
  matcher: [
    "/((?!admin(?:/|$)|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
