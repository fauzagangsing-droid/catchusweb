import type { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

// Set by fetch for its own connection, or describing a body it already decoded.
const REQUEST_HEADERS = ["connection", "content-length", "host", "transfer-encoding"];
const RESPONSE_HEADERS = ["connection", "content-encoding", "content-length", "transfer-encoding"];

function without(headers: Headers, names: string[]) {
  const copy = new Headers(headers);
  names.forEach((name) => copy.delete(name));
  return copy;
}

/**
 * Hands every /api request to the Rust service in backend/. It is private, so
 * only server code can reach it. The middleware has already refreshed the
 * session cookie by the time a request gets here.
 */
async function forward(request: NextRequest) {
  try {
    const { pathname, search } = request.nextUrl;
    const response = await fetch(new URL(pathname + search, process.env.BACKEND_URL), {
      method: request.method,
      headers: without(request.headers, REQUEST_HEADERS),
      body: request.body ? await request.arrayBuffer() : undefined,
      cache: "no-store",
      redirect: "manual",
    });
    return new Response(response.body, {
      status: response.status,
      headers: without(response.headers, RESPONSE_HEADERS),
    });
  } catch (error) {
    console.error("The Rust API could not be reached.", error);
    return Response.json(
      { error: "Layanan sedang bermasalah. Coba lagi sebentar lagi." },
      { status: 502 }
    );
  }
}

export { forward as DELETE, forward as GET, forward as PATCH, forward as POST };
