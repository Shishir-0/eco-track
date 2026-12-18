import { NextRequest, NextResponse } from 'next/server';

const ACCESS_COOKIE_NAME = 'ecotrack_access';
const REFRESH_COOKIE_NAME = 'ecotrack_refresh';

function getAuthSecret(): string | null {
  const secret =
    process.env.AUTH_SECRET ||
    process.env.JWT_ACCESS_SECRET ||
    (process.env.NODE_ENV !== 'production' ? 'ecotrack_dev_auth_secret_change_in_prod' : null);
  if (!secret || secret.startsWith('replace_with_')) {
    return null;
  }
  return secret;
}

function base64UrlToUint8Array(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function verifyHs256JwtEdge(
  token: string,
  secret: string,
): Promise<{ sub?: string; role?: string; exp?: number } | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  try {
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const data = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const sig = base64UrlToUint8Array(sigB64);
    const valid = await crypto.subtle.verify('HMAC', key, sig.buffer as ArrayBuffer, data);
    if (!valid) return null;

    const payloadJson = new TextDecoder().decode(base64UrlToUint8Array(payloadB64));
    const payload = JSON.parse(payloadJson) as { sub?: string; role?: string; exp?: number };
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isProtected =
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/partner') ||
    pathname.startsWith('/onboarding');

  if (!isProtected) {
    return NextResponse.next();
  }

  const accessToken = req.cookies.get(ACCESS_COOKIE_NAME)?.value;
  const refreshToken = req.cookies.get(REFRESH_COOKIE_NAME)?.value;

  if (!accessToken && !refreshToken) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (accessToken) {
    const secret = getAuthSecret();
    if (!secret) {
      return NextResponse.json(
        { statusCode: 500, message: 'Server authentication secret is not configured' },
        { status: 500 },
      );
    }
    const payload = await verifyHs256JwtEdge(accessToken, secret);
    if (payload) {
      const role = String(payload.role || '');
      if (
        pathname.startsWith('/admin') &&
        role !== 'INSTITUTION_ADMIN' &&
        role !== 'SUPER_ADMIN'
      ) {
        return NextResponse.redirect(new URL('/dashboard', req.url));
      }
      if (
        pathname.startsWith('/partner') &&
        role !== 'WASTE_PARTNER' &&
        role !== 'SUPER_ADMIN'
      ) {
        return NextResponse.redirect(new URL('/dashboard', req.url));
      }
    } else if (!refreshToken) {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('expired', '1');
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/admin/:path*', '/partner/:path*', '/onboarding'],
};
