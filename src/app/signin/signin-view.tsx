"use client";

// ─────────────────────────────────────────────────────────────────────────────
// SignInView — client view for the Sign in screen (spec §5.9).
//
// Split layout (frame `1027:24239`):
//   • Left banner (~830px): full-bleed farm hero photo (`1039:25445`, exported to
//     public/signin-hero.png) with the white script FreshTerra wordmark
//     (`1039:25447`, public/freshterra-wordmark.png) overlaid centered-left, per
//     the Figma frame. Both rendered via next/image.
//   • Right form column (~610px; form block 376px): "Welcome" heading,
//     "Sign in to your account to continue" sub, Email + Password boxed inputs,
//     full-width "Sign in" filled-green button.
//
// On submit (mock signIn): ok → router.push("/dashboard").
//
// Tokens only — brand-500/grey-200/text-secondary/etc. ui/Button is neutral-black
// by default → recolored brand green via a token className.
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
// ─────────────────────────────────────────────────────────────────────────────

import * as React from "react";
import Image from "next/image";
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
      {/* ── Left banner (~830px) — farm hero photo + script wordmark (§5.9). ──
          Hero photo `1039:25445` (public/signin-hero.png) fills the panel;
          the white script wordmark `1039:25447` (public/freshterra-wordmark.png,
          318×109, transparent PNG) overlays it centered-left per the Figma frame. */}
      <div className="relative hidden w-[830px] shrink-0 overflow-hidden lg:block">
        {/* Decorative hero photo — alt="" + aria-hidden (the wordmark below
            carries the brand name; the photo conveys no extra info to AT). */}
        <Image
          src="/signin-hero.png"
          alt=""
          aria-hidden="true"
          fill
          priority
          sizes="830px"
          className="object-cover"
        />
        {/* Localized legibility scrim — the white script sits over the brightest,
            most sunlit region of the photo, so a soft neutral radial darken
            (not a brand color) sits directly behind the wordmark to lift contrast
            while keeping the rest of the photo untouched and dominant. Centered on
            the wordmark box (Figma: x≈256/830, y≈430/969). */}
        <div
          aria-hidden="true"
          className="absolute left-[256px] top-[430px] z-[5] h-[109px] w-[318px] scale-[1.9] rounded-full bg-[radial-gradient(closest-side,rgba(0,0,0,0.55),transparent)] blur-md"
        />
        {/* Script wordmark overlay, positioned centered-left per the frame
            (Figma: x≈256/830, y≈430/969; ~318px wide in the design).
            Uses the repo's real high-res script logo (public/logo.png,
            transparent) rendered WHITE via brightness-0+invert — the direct
            Figma export of node 1039:25447 flattened to a solid white box
            (white script on white canvas), so the filtered real logo is the
            faithful asset. Drop-shadow separates it from the photo. */}
        <Image
          src="/logo.png"
          alt="FreshTerra"
          width={1248}
          height={593}
          priority
          className="absolute left-[256px] top-[400px] z-10 h-auto w-[318px] brightness-0 invert [filter:brightness(0)_invert(1)_drop-shadow(0_2px_6px_rgba(0,0,0,0.5))]"
        />
      </div>

      {/* ── Right form column (~610px; form block 376px) (§5.9). ── */}
      <div className="flex min-w-0 flex-1 items-center justify-center bg-background px-6 py-12">
        <div className="w-full max-w-[376px]">
          {/* VISUAL-QA (SI-05 / SI-09): heading is Manrope Bold 34px, line-height
              1.3, letter-spacing 0 (was 36px / -0.9px tracking). Pure black. */}
          <h1 className="text-[34px] font-bold leading-[1.3] tracking-normal text-black">
            Welcome
          </h1>
          {/* VISUAL-QA (SI-06): subheading letter-spacing 0.2px. */}
          <p className="mt-2 text-lg tracking-[0.2px] text-text-secondary">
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
                className="h-[43px] rounded-full border-grey-200 shadow-none placeholder:text-text-grey focus-visible:ring-brand-500"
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
                className="h-[43px] rounded-full border-grey-200 shadow-none placeholder:text-text-grey focus-visible:ring-brand-500"
              />
            </div>

            {/* §9 Q5: undesigned error region — minimal, token-colored. */}
            {error && (
              <p role="alert" className="text-sm text-status-breach">
                {error}
              </p>
            )}

            {/* VISUAL-QA (SI-03 / SI-04 / SI-08 / SI-10): pill radius (rounded-full),
                no drop-shadow, label Manrope Bold 16, copy "Sign In", text #fefefe. */}
            <Button
              type="submit"
              disabled={submitting}
              className="h-12 w-full rounded-full bg-brand-500 text-base font-bold text-[#fefefe] shadow-none hover:bg-brand-500/90"
            >
              {submitting ? "Signing in…" : "Sign In"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default SignInView;
