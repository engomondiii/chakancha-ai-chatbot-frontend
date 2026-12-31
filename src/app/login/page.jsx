"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2, Mail } from "lucide-react";
import { useAuth } from "@/lib/hooks/useAuth";
import { LogoMark } from "@/components/common/Logo";
import { isValidEmail } from "@/lib/utils/validation";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams?.get("redirect") || "/account";

  const { login, isAuthenticated, authLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [unverified, setUnverified] = useState(false);

  //
  // Whether the customer has finished with the email box yet.
  //
  // The address is judged the moment it is typed, but complaining that moment
  // would turn the field red at "n" of "njeri@..." — telling someone they are
  // wrong while they are still halfway through saying it. So the red line
  // waits until they leave the box. Clicking the dead Sign-in button also
  // leaves it, so anyone who tries to click gets the explanation right then,
  // rather than a button that does nothing and says nothing.
  //
  const [emailTouched, setEmailTouched] = useState(false);

  const trimmedEmail = email.trim();

  //
  // Empty is not an error. Someone who has typed nothing is not wrong yet, and
  // a greyed-out button on an empty form already says what it needs to. Only
  // something typed that is not an address earns the red line.
  //
  const emailLooksWrong = Boolean(trimmedEmail) && !isValidEmail(trimmedEmail);
  const emailError =
    emailTouched && emailLooksWrong
      ? "Enter a valid email address, like you@example.com"
      : "";

  // What stops the button. Kept in one place so the disabled state, the
  // greying and the cursor cannot disagree about whether it can be pressed.
  const cannotSubmit = loading || !trimmedEmail || !password || emailLooksWrong;

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace(redirect);
    }
  }, [isAuthenticated, authLoading, redirect, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    //
    // The button is already disabled for all of this. Checked again because a
    // disabled button is a courtesy, not a lock: a form still submits on Enter
    // in some browsers, and the attribute can simply be deleted in devtools.
    // Showing the error here too means a submit that gets through still says
    // why it went nowhere instead of failing silently.
    //
    if (!email.trim() || !password) return;
    if (!isValidEmail(email.trim())) {
      setEmailTouched(true);
      return;
    }
    setLoading(true);
    setError("");
    setUnverified(false);

    const result = await login(email.trim(), password);
    if (result?.success) {
      router.replace(redirect);
    } else {
      const msg = result?.error || "Invalid email or password.";
      // Detect unverified account error from backend
      if (msg.toLowerCase().includes("verify your email")) {
        setUnverified(true);
      } else {
        setError(msg);
      }
      setLoading(false);
    }
  };

  if (authLoading) return null;

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "var(--spacing-lg)",
        backgroundColor: "var(--color-soft-white)",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 420,
          backgroundColor: "white",
          border: "1px solid var(--color-border)",
          borderRadius: "var(--radius-xl)",
          padding: "var(--spacing-2xl)",
          display: "flex",
          flexDirection: "column",
          gap: "var(--spacing-xl)",
        }}
      >
        {/* Logo */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: "50%",
              backgroundColor: "var(--color-tea-green)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <LogoMark tone="white" size="sm" clickable={false} />
          </div>
          <div style={{ textAlign: "center" }}>
            <h1
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 22,
                fontWeight: 600,
                color: "var(--color-earth-brown)",
                margin: "0 0 4px",
              }}
            >
              Welcome back
            </h1>
            <p
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: 14,
                color: "var(--color-text-secondary)",
                margin: 0,
              }}
            >
              Sign in to your Chakancha account
            </p>
          </div>
        </div>

        {/* Unverified account banner */}
        {unverified && (
          <div
            style={{
              display: "flex",
              gap: 12,
              backgroundColor: "rgba(255, 165, 0, 0.06)",
              border: "1.5px solid rgba(255, 165, 0, 0.3)",
              borderRadius: "var(--radius-md)",
              padding: "var(--spacing-md)",
            }}
          >
            <Mail
              size={18}
              color="#D97706"
              style={{ flexShrink: 0, marginTop: 1 }}
            />
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <p
                style={{
                  fontFamily: "var(--font-sans)",
                  fontSize: 14,
                  fontWeight: 600,
                  color: "#92400E",
                  margin: 0,
                }}
              >
                Please verify your email
              </p>
              <p
                style={{
                  fontFamily: "var(--font-sans)",
                  fontSize: 13,
                  color: "#92400E",
                  margin: 0,
                  lineHeight: 1.5,
                }}
              >
                Check your inbox for the verification link we sent when you
                signed up. The link expires after 24 hours.
              </p>
            </div>
          </div>
        )}

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "var(--spacing-md)",
          }}
        >
          {/* Email */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: 14,
                fontWeight: 500,
                color: "var(--color-text-primary)",
              }}
            >
              Email address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError("");
                setUnverified(false);
                // Typing again takes the red line away. Being corrected while
                // you are busy correcting yourself is just noise.
                setEmailTouched(false);
              }}
              onBlur={() => setEmailTouched(true)}
              placeholder="you@example.com"
              required
              autoComplete="email"
              aria-invalid={emailError ? "true" : undefined}
              aria-describedby={emailError ? "login-email-error" : undefined}
              style={{
                width: "100%",
                padding: "12px 16px",
                boxSizing: "border-box",
                fontFamily: "var(--font-sans)",
                fontSize: 15,
                color: "var(--color-text-primary)",
                backgroundColor: "white",
                border: `1.5px solid ${
                  error || emailError
                    ? "var(--color-error)"
                    : "var(--color-border)"
                }`,
                borderRadius: "var(--radius-md)",
                outline: "none",
              }}
            />
            {/*
              Sits inside the email block, directly under its own box, so the
              message is attached to the field it is about. The form-wide
              error below the password field is a different thing: that one
              is the server's answer, this one is about this box.
            */}
            {emailError && (
              <p
                id="login-email-error"
                role="alert"
                style={{
                  fontFamily: "var(--font-sans)",
                  fontSize: 13,
                  color: "var(--color-error)",
                  margin: 0,
                }}
              >
                {emailError}
              </p>
            )}
          </div>

          {/* Password */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <label
                style={{
                  fontFamily: "var(--font-sans)",
                  fontSize: 14,
                  fontWeight: 500,
                  color: "var(--color-text-primary)",
                }}
              >
                Password
              </label>
              <a
                href="/forgot-password"
                style={{
                  fontFamily: "var(--font-sans)",
                  fontSize: 13,
                  color: "var(--color-tea-green)",
                  textDecoration: "none",
                }}
              >
                Forgot password?
              </a>
            </div>
            <div style={{ position: "relative" }}>
              <input
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                  setUnverified(false);
                }}
                placeholder="Your password"
                required
                autoComplete="current-password"
                style={{
                  width: "100%",
                  padding: "12px 44px 12px 16px",
                  boxSizing: "border-box",
                  fontFamily: "var(--font-sans)",
                  fontSize: 15,
                  color: "var(--color-text-primary)",
                  backgroundColor: "white",
                  border: `1.5px solid ${error ? "var(--color-error)" : "var(--color-border)"}`,
                  borderRadius: "var(--radius-md)",
                  outline: "none",
                }}
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                style={{
                  position: "absolute",
                  right: 12,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--color-text-secondary)",
                  display: "flex",
                  padding: 2,
                }}
              >
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Error */}
          {error && (
            <p
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: 13,
                color: "var(--color-error)",
                margin: 0,
              }}
            >
              {error}
            </p>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={cannotSubmit}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              width: "100%",
              padding: "13px",
              backgroundColor: "var(--color-tea-green)",
              color: "white",
              border: "none",
              borderRadius: "var(--radius-md)",
              fontFamily: "var(--font-sans)",
              fontSize: 15,
              fontWeight: 600,
              //
              // The cursor used to read "pointer" whenever the button was
              // disabled for anything other than loading, so a dead button
              // still invited the click it was going to ignore. All three --
              // disabled, greyed, and the cursor -- now come from the same
              // value, so they cannot tell the customer different things.
              //
              cursor: cannotSubmit ? "not-allowed" : "pointer",
              opacity: cannotSubmit ? 0.7 : 1,
              marginTop: 4,
            }}
          >
            {loading ? (
              <>
                <Loader2
                  size={16}
                  style={{ animation: "spin 1s linear infinite" }}
                />{" "}
                Signing in…
              </>
            ) : (
              "Sign in"
            )}
          </button>
        </form>

        {/* Sign up link */}
        <p
          style={{
            fontFamily: "var(--font-sans)",
            fontSize: 14,
            color: "var(--color-text-secondary)",
            textAlign: "center",
            margin: 0,
          }}
        >
          Don't have an account?{" "}
          <a
            href="/signup"
            style={{
              color: "var(--color-tea-green)",
              fontWeight: 500,
              textDecoration: "none",
            }}
          >
            Create one
          </a>
        </p>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
