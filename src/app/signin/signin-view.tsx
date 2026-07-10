"use client";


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

const EMAIL_MAX = 254;
const PASSWORD_MAX = 128;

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
  const [error, setError] = React.useState<string | null>(null);
  const [emailError, setEmailError] = React.useState<string | null>(null);
  const [passwordError, setPasswordError] = React.useState<string | null>(null);
  const [showPassword, setShowPassword] = React.useState(false);
  const [capsLock, setCapsLock] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);

  const emailRef = React.useRef<HTMLInputElement>(null);
  const passwordRef = React.useRef<HTMLInputElement>(null);
  const returnToRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    returnToRef.current = sanitizeReturnTo(params.get("returnTo"));

    const reason = params.get("reason") ?? takeSessionEndReason();
    if (reason === "expired") setNotice("Your session has expired. Please log in again.");

    if (params.get("logout")) {
      void logoutAction().then(() => reloadSession());
      return;
    }
    if (isAuthenticated() && !isSessionExpired()) {
      router.replace(returnToRef.current ?? "/dashboard");
    }
  }, [router]);

  const syncCapsLock = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLock(e.getModifierState("CapsLock"));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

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
      const res = await loginAction(email.trim(), password, getDeviceId());
      if (!res.ok) {
        setError(res.message);
        return;
      }
      reloadSession();
      router.push(returnToRef.current ?? "/dashboard");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full">
      <div className="relative hidden w-[830px] shrink-0 overflow-hidden lg:block">
        <Image
          src="/signin-hero.png"
          alt=""
          aria-hidden="true"
          fill
          priority
          sizes="830px"
          className="object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute left-[256px] top-[430px] z-[5] h-[109px] w-[318px] scale-[1.9] rounded-full bg-[radial-gradient(closest-side,rgba(0,0,0,0.55),transparent)] blur-md"
        />
        <Image
          src="/logo.png"
          alt="FreshTerra"
          width={1248}
          height={593}
          priority
          className="absolute left-[256px] top-[400px] z-10 h-auto w-[318px] brightness-0 invert [filter:brightness(0)_invert(1)_drop-shadow(0_2px_6px_rgba(0,0,0,0.5))]"
        />
      </div>

      <div className="flex min-w-0 flex-1 items-center justify-center bg-background px-6 py-12">
        <div className="w-full max-w-[376px]">
          <h1 className="text-[34px] font-bold leading-[1.3] tracking-normal text-black">
            Welcome
          </h1>
          <p className="mt-2 text-lg tracking-[0.2px] text-text-secondary">
            Sign in to your account to continue
          </p>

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
                    setCapsLock(false);
                  }}
                  onKeyUp={syncCapsLock}
                  onKeyDown={syncCapsLock}
                  className="h-[43px] rounded-full border-grey-200 pr-12 shadow-none placeholder:text-text-grey focus-visible:ring-brand-500 aria-[invalid=true]:border-status-breach aria-[invalid=true]:focus-visible:ring-status-breach"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-text-grey transition-colors hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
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

            {error && (
              <p role="alert" className="text-sm text-status-breach">
                {error}
              </p>
            )}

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
