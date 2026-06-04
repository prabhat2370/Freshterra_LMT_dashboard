"use client";

// ─────────────────────────────────────────────────────────────────────────────
// SignInView — client view for the Sign in screen (spec §5.9).
//
// Split layout (frame `1027:24239`):
//   • Left banner (~830px): full-bleed farm hero photo + overlay tint + centered
//     FreshTerra wordmark. ASSETS NOT EXPORTED (the photo `1039:25445` + wordmark
//     `1039:25447` are Figma nodes; no asset in the repo) → rendered as a
//     brand-token gradient placeholder with a text wordmark + gap comment. Swap
//     for next/image when the exported assets land (asset-export task, §5.9).
//   • Right form column (~610px; form block 376px): "Welcome" heading,
//     "Sign in to your account to continue" sub, Email + Password boxed inputs,
//     full-width "Sign in" filled-green button.
//
// On submit (mock signIn): ok → router.push("/dashboard").
//
// Tokens only — brand-500/brand-800/grey-200/text-secondary/etc. The hero too:
// no raw hex (gradient uses brand tokens). ui/Button is neutral-black by default
// → recolored brand green via a token className.
//
// a11y: labeled inputs (htmlFor/id), autocomplete attrs (email / current-password),
// type="submit" button inside a <form> with onSubmit (Enter submits).
//
// GAPS / OPEN QUESTIONS (undesigned, gap-commented):
//  - §9 Q5: error / loading / field-validation / disabled states NOT designed.
//    Minimal handling only: a generic inline error region if mock signIn returns
//    { ok:false } (i.e. empty credentials), and a "Signing in…" button label
//    while pending. No designed error styling — uses status-breach token.
//  - §9 Q10: MOCK-ONLY, no real auth/session, NO route guard (see page.tsx).
//  - Hero photo + wordmark assets not exported → placeholder (see above).
// ─────────────────────────────────────────────────────────────────────────────

import * as React from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { signIn } from "@/lib/dashboard-mock";
import type { SignInForm } from "@/types/dashboard";

export function SignInView() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  // §9 Q5: error state undesigned — minimal generic inline message only.
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const form: SignInForm = { email, password };
    try {
      const { ok } = await signIn(form);
      if (ok) {
        // §5.9 / §5.10: on success redirect to the dashboard home.
        router.push("/dashboard");
      } else {
        // PROPOSED copy — no error string designed (§9 Q5).
        setError("Please enter your email and password.");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full">
      {/* ── Left banner (~830px) — hero photo placeholder + wordmark (§5.9). ──
          GAP: real hero photo `1039:25445` + wordmark PNG `1039:25447` not
          exported. Brand-token gradient placeholder with text wordmark stands
          in; replace with <Image> once assets are exported. */}
      <div
        className="relative hidden w-[830px] shrink-0 items-center justify-center bg-brand-500 lg:flex"
        role="img"
        aria-label="FreshTerra farm imagery"
      >
        {/* Overlay tint (`1039:25446`) — darken toward brand-800 for contrast. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-brand-500 to-brand-800"
        />
        {/* Centered wordmark placeholder (`1039:25447`, ~318×109). */}
        <span className="relative z-10 text-4xl font-bold tracking-tight text-white">
          FreshTerra
        </span>
      </div>

      {/* ── Right form column (~610px; form block 376px) (§5.9). ── */}
      <div className="flex min-w-0 flex-1 items-center justify-center bg-background px-6 py-12">
        <div className="w-full max-w-[376px]">
          <h1 className="text-4xl font-bold tracking-tight text-foreground">
            Welcome
          </h1>
          <p className="mt-2 text-lg text-text-secondary">
            Sign in to your account to continue
          </p>

          <form className="mt-8 flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="signin-email" className="text-sm text-foreground">
                Email
              </Label>
              <Input
                id="signin-email"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 border-grey-200 focus-visible:ring-brand-500"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="signin-password" className="text-sm text-foreground">
                Password
              </Label>
              <Input
                id="signin-password"
                type="password"
                name="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 border-grey-200 focus-visible:ring-brand-500"
              />
            </div>

            {/* §9 Q5: undesigned error region — minimal, token-colored. */}
            {error && (
              <p role="alert" className="text-sm text-status-breach">
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={submitting}
              className="h-12 w-full bg-brand-500 text-white hover:bg-brand-500/90"
            >
              {submitting ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default SignInView;
