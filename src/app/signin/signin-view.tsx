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
// type="submit" button inside a <form> with onSubmit (Enter submits). Invalid
// fields carry aria-invalid + aria-describedby pointing at their error message.
//
// Form/input validation (spec "Login cases — section A"):
//  - A1/A2: empty email / empty password block submit with an inline field error.
//  - A3:    email must match a basic address shape.
//  - A4:    email is trimmed before validation + submit (whitespace-only = empty).
//  - A5/A6: submit disabled + "Signing in…" while pending; Enter submits (form).
//  - A7:    password show/hide toggle (eye button).
//  - A8:    caps-lock hint shown while typing the password.
//  - A10:   maxLength caps on both fields.
// Field errors clear as the user edits; the generic region still surfaces auth /
// network failures returned by login() (section B).
//
// GAPS / OPEN QUESTIONS:
//  - §9 Q10: MOCK-ONLY, no real auth/session, NO route guard (see page.tsx).
// ─────────────────────────────────────────────────────────────────────────────

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { loginAction, logoutAction } from "@/lib/auth/auth-actions";
import { getDeviceId } from "@/lib/auth/device";
import { isAuthenticated, isSessionExpired, takeSessionEndReason, reloadSession } from "@/lib/auth/session";

// Field length caps (A10) — generous, just to bound abuse/paste. RFC max email
// length is 254; password upper bound is arbitrary-but-sane.
const EMAIL_MAX = 254;
const PASSWORD_MAX = 128;

// Pragmatic email shape check (A3) — `something@something.tld`, no spaces. We
// don't try to fully implement RFC 5322; the backend is the real authority.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(value: string): string | null {
  const v = value.trim();
  if (!v) return "Please enter your email.";
  if (!EMAIL_RE.test(v)) return "Please enter a valid email address.";
  return null;
}

function validatePassword(value: string): string | null {
  if (!value) return "Please enter your password.";
  return null;
}

// E-36: only honour an in-app, single-segment-rooted path as the post-login
// destination — never an absolute URL (`//evil.com`, `https://…`) or a bounce
// back to /signin. Anything else falls through to the dashboard.
function sanitizeReturnTo(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (value === "/signin" || value.startsWith("/signin?") || value.startsWith("/signin/")) {
    return null;
  }
  return value;
}

export function SignInView() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  // Generic auth/network error (section B) — distinct from per-field errors.
  const [error, setError] = React.useState<string | null>(null);
  // Per-field validation errors (A1–A4). null = no error.
  const [emailError, setEmailError] = React.useState<string | null>(null);
  const [passwordError, setPasswordError] = React.useState<string | null>(null);
  // A7: reveal password as plain text.
  const [showPassword, setShowPassword] = React.useState(false);
  // A8: caps-lock active while focused in the password field.
  const [capsLock, setCapsLock] = React.useState(false);
  // C-24/E: banner shown when the user was bounced here by an expired session.
  const [notice, setNotice] = React.useState<string | null>(null);

  const emailRef = React.useRef<HTMLInputElement>(null);
  const passwordRef = React.useRef<HTMLInputElement>(null);
  // E-36: where to land after a successful sign-in (validated in the effect).
  const returnToRef = React.useRef<string | null>(null);

  // Mount: reconcile how we arrived at /signin.
  //   • ?logout=1  → this is a logout boundary (the server-action logout in the
  //     rider-detail TopBar can't clear the client session, so it flags here);
  //     clear the session and stay on the form (E + C-26).
  //   • already authenticated, no logout flag → a logged-in user hit /signin
  //     directly; send them on (E-35).
  //   • otherwise → show the form, surfacing an expiry reason if present (C-24).
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    returnToRef.current = sanitizeReturnTo(params.get("returnTo"));

    const reason = params.get("reason") ?? takeSessionEndReason();
    if (reason === "expired") setNotice("Your session has expired. Please log in again.");

    if (params.get("logout")) {
      // Clear the session server-side (cookies), then drop the client cache.
      void logoutAction().then(() => reloadSession());
      return;
    }
    // Only bounce an already-signed-in user onward when the session is genuinely
    // valid. A present-but-EXPIRED token must NOT redirect — otherwise it pings
    // back to a dashboard route whose AuthGate immediately returns here, causing a
    // /signin ↔ /dashboard redirect loop (the "blinking" login page). Mirror the
    // AuthGate guard: authenticated AND not expired.
    if (isAuthenticated() && !isSessionExpired()) {
      router.replace(returnToRef.current ?? "/dashboard");
    }
  }, [router]);

  // Track caps-lock from keyboard events on the password field (A8).
  const syncCapsLock = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLock(e.getModifierState("CapsLock"));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    // A1–A4: validate before hitting the network; focus the first bad field.
    const emailErr = validateEmail(email);
    const passwordErr = validatePassword(password);
    setEmailError(emailErr);
    setPasswordError(passwordErr);
    if (emailErr || passwordErr) {
      (emailErr ? emailRef : passwordRef).current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      // loginAction POSTs /auth/lm/login on the SERVER and sets the token cookies
      // there. A4: submit the trimmed email so trailing spaces never reach the backend.
      const res = await loginAction(email.trim(), password, getDeviceId());
      if (!res.ok) {
        // Auth/network failure (section B) — show the mapped message.
        setError(res.message);
        return;
      }
      // Cookies are set server-side — refresh the client session cache, then go.
      reloadSession();
      // E-36: return to the originally-requested page when we have a safe one.
      // NOTE: no router.refresh() here — router.push() to /dashboard already does a
      // fresh server render that reads the just-set auth cookies, so a refresh only
      // duplicated the whole /dashboard fetch chain (push → /dashboard → redirect to
      // ?storeId= → fetch; refresh repeated it). reloadSession() covers the client
      // session cache. (Refresh would only be needed if we stayed on the same route.)
      router.push(returnToRef.current ?? "/dashboard");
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

          {/* C-24: session-expiry / sign-in-again notice (distinct from errors). */}
          {notice && (
            <p
              role="status"
              className="mt-6 rounded-lg bg-grey-100 px-4 py-3 text-sm text-text-secondary"
            >
              {notice}
            </p>
          )}

          <form className="mt-8 flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="signin-email" className="text-sm text-foreground">
                Email
              </Label>
              <Input
                ref={emailRef}
                id="signin-email"
                type="email"
                name="email"
                inputMode="email"
                autoComplete="email"
                maxLength={EMAIL_MAX}
                placeholder="Enter your email"
                value={email}
                aria-invalid={emailError ? true : undefined}
                aria-describedby={emailError ? "signin-email-error" : undefined}
                onChange={(e) => {
                  setEmail(e.target.value);
                  // Clear errors as the user corrects the field (A1–A4).
                  if (emailError) setEmailError(null);
                  if (error) setError(null);
                }}
                onBlur={(e) => setEmailError(validateEmail(e.target.value))}
                className="h-[43px] rounded-full border-grey-200 shadow-none placeholder:text-text-grey focus-visible:ring-brand-500 aria-[invalid=true]:border-status-breach aria-[invalid=true]:focus-visible:ring-status-breach"
              />
              {emailError && (
                <p id="signin-email-error" role="alert" className="text-sm text-status-breach">
                  {emailError}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="signin-password" className="text-sm text-foreground">
                Password
              </Label>
              {/* relative wrapper hosts the show/hide eye button (A7). */}
              <div className="relative">
                <Input
                  ref={passwordRef}
                  id="signin-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  maxLength={PASSWORD_MAX}
                  placeholder="Enter your password"
                  value={password}
                  aria-invalid={passwordError ? true : undefined}
                  aria-describedby={
                    [passwordError ? "signin-password-error" : null, capsLock ? "signin-capslock" : null]
                      .filter(Boolean)
                      .join(" ") || undefined
                  }
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                    if (error) setError(null);
                  }}
                  onBlur={(e) => {
                    setPasswordError(validatePassword(e.target.value));
                    setCapsLock(false); // hide the caps-lock hint once we leave the field
                  }}
                  onKeyUp={syncCapsLock}
                  onKeyDown={syncCapsLock}
                  className="h-[43px] rounded-full border-grey-200 pr-12 shadow-none placeholder:text-text-grey focus-visible:ring-brand-500 aria-[invalid=true]:border-status-breach aria-[invalid=true]:focus-visible:ring-status-breach"
                />
                <button
                  type="button"
                  // type="button" keeps Enter submitting the form, not toggling;
                  // kept in the tab order so keyboard-only users can reveal too.
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-text-grey transition-colors hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {/* A8: caps-lock warning while typing the password. */}
              {capsLock && (
                <p id="signin-capslock" className="text-sm text-text-secondary">
                  Caps Lock is on.
                </p>
              )}
              {passwordError && (
                <p id="signin-password-error" role="alert" className="text-sm text-status-breach">
                  {passwordError}
                </p>
              )}
            </div>

            {/* Generic auth/network error region (section B) — token-colored. */}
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
