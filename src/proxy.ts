import { NextResponse, type NextRequest } from "next/server";

/** Vérification optimiste : sans cookie de session, redirection vers la connexion. La vraie vérification est faite côté serveur. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/login") && !req.cookies.has("sms_session")) {
    const login = pathname.startsWith("/admin/secretariat") ? "/admin/login/secretariat" : "/admin/login";
    return NextResponse.redirect(new URL(login, req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*"] };
