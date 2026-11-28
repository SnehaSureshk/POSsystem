import { DEMO_CLAIMS } from './mock-claims';

function base64UrlEncode(obj: unknown): string {
  const json = JSON.stringify(obj);
  const base64 = btoa(unescape(encodeURIComponent(json)));
  return base64.replace(/=+$/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

export function createDemoJwt(extra: Record<string, string> = {}): string {
  const header = { alg: 'none', typ: 'JWT' };
  const payload: Record<string, string> = {
    sub: 'user-admin',
    nameid: 'user-admin',
    email: 'admin@demo.com',
    unique_name: 'admin@demo.com',
    locationIds: 'loc-main,loc-2',
    ...extra,
  };
  for (const claim of DEMO_CLAIMS) {
    payload[claim] = 'true';
  }
  return `${base64UrlEncode(header)}.${base64UrlEncode(payload)}.`;
}
