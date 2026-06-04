// ─────────────────────────────────────────────────────────────────────────────
// app/signin/page.tsx — Sign in screen (spec §5.9, route §5.10).
//
// Lives OUTSIDE the (dashboard) group: a root-level route with NO sidebar /
// TopBar / dashboard shell (the design frame `1027:24239` is a full-bleed
// 1440×969 split — hero left, form right). Submit (mock) → redirect /dashboard.
//
// NOT route-guarded: auth is MOCK-ONLY (§9 Q10). There is no auth/session
// library in the repo; this is a presentational form. We intentionally add NO
// middleware and NO guard on (dashboard) routes — that is a product/eng decision
// (§9 Q10), not something to invent here. `/` still redirects to /dashboard.
//
// Boundary: signin/** is DEV F's. ui primitives + dashboard-mock signIn() are
// merged shared code consumed read-only via their public APIs.
// ─────────────────────────────────────────────────────────────────────────────

import { SignInView } from "./signin-view";

export default function SignInPage() {
  return <SignInView />;
}
