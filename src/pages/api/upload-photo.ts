/**
 * /api/upload-photo — dezactivat (410 Gone).
 *
 * Formularul public de încărcare a fost eliminat din /momente-cu-mirii/ în martie 2026,
 * iar pe Cloudflare Workers nu există disc persistent sau `sharp` pentru procesare.
 * Pozele mirilor se primesc prin fluxul cu token din /upload/[token]/ (Google Drive).
 * Endpoint-ul rămâne doar ca răspuns explicit pentru clienții vechi.
 */
import type { APIRoute } from 'astro';
import { checkOrigin } from '../../lib/cors.js';

export const prerender = false;

function jsonResponse(data: unknown, status = 200, corsOrigin: string | null = null): Response {
  const corsHeaders: Record<string, string> = corsOrigin !== null
    ? { 'Access-Control-Allow-Origin': corsOrigin, 'Vary': 'Origin' }
    : {};
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
      ...corsHeaders,
    },
  });
}

export const OPTIONS: APIRoute = ({ request }) => {
  const cors = checkOrigin(request);
  if (!cors.allowed) {
    return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': cors.origin ?? '',
      'Access-Control-Allow-Methods': 'POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    },
  });
};

export const POST: APIRoute = ({ request }) => {
  const cors = checkOrigin(request);
  if (!cors.allowed) {
    return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  return jsonResponse(
    { error: 'Încărcarea publică de fotografii nu mai este disponibilă. Trimite pozele prin linkul primit de la formație.' },
    410,
    cors.origin,
  );
};