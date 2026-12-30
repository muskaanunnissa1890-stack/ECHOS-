import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleApiRequest } from './_lib/handler.js';

interface VercelLikeRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

async function readRawBody(req: IncomingMessage): Promise<string> {
  const chunks: Uint8Array[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf-8');
}

function sendJsonError(res: ServerResponse, status: number, message: string): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ error: message }));
}

export default async function vercelHandler(
  req: VercelLikeRequest,
  res: ServerResponse,
): Promise<void> {
  try {
    const method = (req.method || 'GET').toUpperCase();
    const protoHeader = req.headers['x-forwarded-proto'];
    const proto = (Array.isArray(protoHeader) ? protoHeader[0] : protoHeader) || 'https';
    const host = req.headers.host || 'localhost';
    const requestUrl = new URL(req.url || '/api/health', `${proto}://${host}`);

    const rawRouteParam =
      requestUrl.searchParams.get('route') ||
      (Array.isArray(req.query?.route) ? req.query?.route[0] : req.query?.route);
    let routeParam: string | undefined;
    if (rawRouteParam) {
      try {
        routeParam = decodeURIComponent(rawRouteParam);
      } catch {
        routeParam = rawRouteParam;
      }
    }

    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const v of value) headers.append(key, v);
      } else {
        headers.set(key, value);
      }
    }

    let body: string | undefined;
    if (method !== 'GET' && method !== 'HEAD') {
      if (req.body !== undefined && req.body !== null) {
        body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
        headers.delete('content-length');
        headers.delete('transfer-encoding');
      } else {
        const raw = await readRawBody(req);
        body = raw || undefined;
      }
    }

    const webRequest = new Request(requestUrl.toString(), {
      method,
      headers,
      body,
    });

    const webResponse = await handleApiRequest(webRequest, routeParam || undefined);

    res.statusCode = webResponse.status;
    webResponse.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });
    const text = await webResponse.text();
    res.end(text);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unexpected serverless function error.';
    console.error('Vercel API error:', err);
    sendJsonError(res, 500, message);
  }
}
