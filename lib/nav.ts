import type { User } from "./format";

/** লগইনের পর কোথায় যাবে: ?next=/path (শুধু নিজের সাইটের পাথ) → না থাকলে অ্যাডমিন হলে /admin, নইলে /account */
export const afterLoginPath = (u: Pick<User, "role">): string => {
  const n = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("next");
  // "//evil.com" বা "/\evil.com" ধরনের বাইরের লিংকে পাঠানো হয় না
  if (n && /^\/(?![/\\])/.test(n)) return n;
  return u.role === "admin" ? "/admin" : "/account";
};
