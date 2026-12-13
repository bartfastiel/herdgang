// Where to go after signing in (?next=). Only pages of this origin: browsers read "/\\evil.example" and "/<tab>/evil.example"
// as "//evil.example", so the URL parser decides, not a look at the first characters. Returns an absolute URL or "/".
export function safeNext(v: string | null, origin: string): string {
  if (!v || v.charAt(0) !== '/') return '/';
  try {
    const u = new URL(v, origin);
    return u.origin === origin && u.pathname.indexOf('/login') !== 0 ? u.href : '/';
  } catch {
    return '/';
  }
}
