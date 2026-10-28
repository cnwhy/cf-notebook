/**
 * 常量时间字符串比较，避免通过响应时间猜测 token。
 */
export function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  const n = Math.max(ab.length, bb.length);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < n; i++) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}

/**
 * 从请求中提取 token：
 *   1. Authorization: Bearer <token>
 *   2. X-API-Token: <token>
 *   3. ?token=<token>（方便 curl / 分享链接，注意会出现在日志里）
 */
export function extractToken(req: Request): string | null {
  const auth = req.headers.get("Authorization");
  if (auth) {
    const m = /^Bearer\s+(.+)$/i.exec(auth.trim());
    if (m) return m[1]!.trim();
  }
  const header = req.headers.get("X-API-Token");
  if (header) return header.trim();

  const url = new URL(req.url);
  const q = url.searchParams.get("token");
  if (q) return q.trim();

  return null;
}

export function isAuthorized(req: Request, expected: string | undefined): boolean {
  if (!expected) return false;
  const got = extractToken(req);
  if (!got) return false;
  return timingSafeEqual(got, expected);
}
