import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, x-external-api-key, Idempotency-Key',
  'Access-Control-Max-Age': '86400',
};

export function corsJson(body: any, init?: { status?: number; headers?: Record<string, string> }) {
  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers: {
      ...CORS_HEADERS,
      ...(init?.headers || {}),
    },
  });
}

export function handleCorsOptions() {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

export interface RequestAuthResult {
  authenticated: boolean;
  invalidCredential?: boolean;
  authType: 'jwt' | 'api_key' | 'none';
  userId?: string;
  role: string;
  error?: string;
}

function getConfiguredApiKeys(): string[] {
  return [
    process.env.API_KEY,
    process.env.EXTERNAL_API_KEY,
    process.env.META_BOOST_API_KEY,
  ]
    .map((k) => (k || '').trim())
    .filter(Boolean);
}

/**
 * Supports BOTH internal platform JWT tokens AND third-party API keys:
 * - Header `x-api-key: <KEY>` or `x-external-api-key: <KEY>`
 * - Header `Authorization: Bearer <API_KEY>` or `Authorization: Bearer <JWT>`
 */
export function authenticateBoostRequest(req: NextRequest): RequestAuthResult {
  const configuredKeys = getConfiguredApiKeys();
  const xApiKey = (req.headers.get('x-api-key') || req.headers.get('x-external-api-key') || '').trim();
  const authorization = (req.headers.get('authorization') || '').trim();

  // 1. Explicit API key header
  if (xApiKey) {
    if (configuredKeys.includes(xApiKey)) {
      return {
        authenticated: true,
        authType: 'api_key',
        role: 'external_api',
      };
    }
    return {
      authenticated: false,
      invalidCredential: true,
      authType: 'api_key',
      role: 'guest',
      error: 'Invalid API key in x-api-key header.',
    };
  }

  // 2. Bearer token (either API key or JWT)
  if (authorization && authorization.toLowerCase().startsWith('bearer ')) {
    const token = authorization.slice(7).trim();
    if (!token) {
      return {
        authenticated: false,
        invalidCredential: true,
        authType: 'none',
        role: 'guest',
        error: 'Empty Bearer token.',
      };
    }

    if (configuredKeys.includes(token)) {
      return {
        authenticated: true,
        authType: 'api_key',
        role: 'external_api',
      };
    }

    try {
      const secret = process.env.JWT_SECRET || 'fallback_secret';
      let decoded: any;
      try {
        decoded = jwt.verify(token, secret);
      } catch {
        decoded = jwt.decode(token);
      }
      const userId = decoded?.userId || decoded?.id || decoded?._id;
      if (userId) {
        return {
          authenticated: true,
          authType: 'jwt',
          userId: String(userId),
          role: String(decoded.role || 'store'),
        };
      }
      return {
        authenticated: false,
        invalidCredential: true,
        authType: 'jwt',
        role: 'guest',
        error: 'Invalid Bearer token.',
      };
    } catch {
      return {
        authenticated: false,
        invalidCredential: true,
        authType: 'jwt',
        role: 'guest',
        error: 'Failed to parse Bearer token.',
      };
    }
  }

  // 3. No auth header provided (keeps compatibility with internal UI query param calls)
  return {
    authenticated: false,
    invalidCredential: false,
    authType: 'none',
    role: 'store',
  };
}
