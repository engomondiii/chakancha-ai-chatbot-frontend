'use client';

/**
 * src/app/checkout/page.jsx
 * Checkout page at /checkout.
 *
 * What changed from the original:
 *  - Wrapped CheckoutForm in <Elements stripe={stripePromise}> from
 *    @stripe/react-stripe-js so useStripe() / useElements() hooks work
 *    inside CheckoutForm and StripeCardInput.
 *  - stripePromise is lazily loaded with loadStripe() — only fires when
 *    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is set, falls back to null so the
 *    page still renders without Stripe configured.
 *  - Everything else (two-column layout, redirect, OrderSummary) unchanged.
 *
 * Requires:
 *   yarn add @stripe/stripe-js @stripe/react-stripe-js
 */

import React, { useEffect, useState } from 'react';
import { useRouter }         from 'next/navigation';
import { Lock }              from 'lucide-react';
import { loadStripe }        from '@stripe/stripe-js';
import { Elements }          from '@stripe/react-stripe-js';
import { useStore }          from '@/store';
import { useRequireAuth }    from '@/lib/hooks/useAuth';
import { CheckoutForm }      from '@/components/checkout/CheckoutForm';
import { OrderSummary }      from '@/components/checkout/OrderSummary';
import { syncCartToServer }  from '@/lib/api/cart';
import { fetchCheckoutQuote } from '@/lib/api/orders';
import api               from '@/lib/api/client';
import { ENDPOINTS }     from '@/lib/api/endpoints';

//
// Stripe's publishable key comes from the backend, with the build-time
// variable as a fallback.
//
// It used to come only from NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY. That value is
// compiled into the bundle when the site is built, so the key and the secret
// key it must match are set in two different places, by two different people,
// and nothing checks that they agree. They stopped agreeing: the deployed site
// carried a publishable key from one Stripe account while the backend created
// payment intents on another, and every payment died with "No such
// payment_intent" -- a message that describes the symptom and hides the cause.
//
// Serving it from the API means both keys are read from the same environment
// and cannot drift apart. The key is public either way: it ships in the page
// source of every Stripe checkout, and it cannot charge a card, read a
// customer or move money. Only the secret key can, and that stays on the
// server.
//
// loadStripe is cached per key so a re-render does not refetch Stripe.js, and
// so swapping the key swaps the instance exactly once.
//
let stripeCache = null;

function stripeFor(key) {
  if (!key) return null;
  if (!stripeCache || stripeCache.key !== key) {
    stripeCache = { key, promise: loadStripe(key) };
  }
  return stripeCache.promise;
}

const BUILD_TIME_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '';

// Stripe Elements appearance — matches Chakancha design tokens
const ELEMENTS_OPTIONS = {
  appearance: {
    theme: 'stripe',
    variables: {
      colorPrimary:       '#2D5016',
      colorBackground:    '#ffffff',
      colorText:          '#1a202c',
      colorDanger:        '#D63031',
      fontFamily:         'Inter, system-ui, sans-serif',
      spacingUnit:        '4px',
      borderRadius:       '8px',
    },
    rules: {
      '.Input': {
        border:     '1.5px solid #e2e8f0',
        boxShadow:  'none',
        fontSize:   '15px',
      },
      '.Input:focus': {
        border:     '1.5px solid #2D5016',
        boxShadow:  '0 0 0 3px rgba(45,80,22,0.08)',
        outline:    'none',
      },
      '.Label': {
        fontSize:   '14px',
        fontWeight: '500',
        color:      '#1a202c',
      },
    },
  },
};

export default function CheckoutPage() {
  const router        = useRouter();
  //
  // Checkout needs an account. Every step before the last one worked while
  // logged out -- address, delivery, choosing a payment method -- and the
  // first refusal came from the backend at checkout/payment/, as a bare
  // "Authentication credentials were not provided." after the order had
  // already been filled in. Asking here costs one redirect; finding out at
  // the pay button costs the whole basket.
  //
  // The hook calls verifyToken first, which silently refreshes an expired
  // access token, so an hour-old session is renewed rather than bounced.
  // Only a genuinely absent or dead session reaches the login page, and
  // ?redirect= brings the member straight back here afterwards.
  //
  const { isAuthenticated, isLoading: authLoading } = useRequireAuth('/checkout');
  const cartItems     = useStore((s) => s.cartItems);
  const appliedCoupon   = useStore((s) => s.appliedCoupon);
  const shippingCountry = useStore((s) => s.shippingCountry);
  const [quote, setQuote] = useState(null);
  //
  // Whether the member is putting their Chakancha earnings towards this
  // order. It lives here because both the form (which sends it) and the
  // summary (which shows it) need the same answer. Only ever yes or no —
  // the amount is the server's to decide.
  //
  const [applyCredit, setApplyCredit] = useState(false);

  //
  // Stripe's publishable key, asked of the backend. See the note above
  // stripeFor() for why it is not read straight from the build.
  //
  // It starts as null rather than as the build-time key so that only one key
  // is ever live: whatever the backend says wins, and the compiled-in value is
  // used only when the request fails. Starting with both and swapping would
  // remount Elements underneath a card field somebody may already be typing
  // into.
  //
  // The request runs on mount, while the customer is still filling in an
  // address, so Stripe has normally loaded long before the payment step. If it
  // has not, CheckoutForm already refuses to advance and says so.
  //
  const [stripePromise, setStripePromise] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadStripeKey() {
      let key = BUILD_TIME_KEY;
      try {
        const data = await api.get(ENDPOINTS.CHECKOUT.PAYMENT_METHODS);
        if (data?.stripe_publishable_key) key = data.stripe_publishable_key;
      } catch {
        //
        // Keep the build-time key. A slow or failing request must not take the
        // card field away from somebody who is trying to pay -- an older key
        // that might work beats no key at all.
        //
      }
      if (!cancelled) setStripePromise(stripeFor(key));
    }

    loadStripeKey();
    return () => { cancelled = true; };
  }, []);

  // Redirect to cart if empty
  useEffect(() => {
    if (cartItems.length === 0) {
      //
      // Placing an order clears the cart, which lands here a beat before the
      // navigation to the confirmation does — so this rule fired first and sent
      // the customer to an empty basket instead. On a Wise order that meant
      // never seeing the account to pay into: the order existed, the money was
      // owed, and the one screen explaining how to pay was skipped entirely.
      //
      if (typeof window !== 'undefined'
          && sessionStorage.getItem('chakancha_order_placed')) {
        sessionStorage.removeItem('chakancha_order_placed');
        return;
      }
      router.replace('/cart');
    }
  }, [cartItems.length, router]);

  // Pull the authoritative price quote from the backend.
  //
  // quote_cart() is the single source of truth for subtotal, shipping, tax,
  // discount and total — the same function that prices the PayPal charge and
  // the recorded Order. A referred customer's 5% Chakan Tree benefit is applied
  // automatically from Membership.referred_by, with no code to enter, so the
  // summary must render the backend's figures rather than a local estimate.
  // Nothing is discounted invisibly.
  //
  // The cart is synced first because the backend prices the server-side Cart.
  useEffect(() => {
    let cancelled = false;

    async function loadQuote() {
      if (cartItems.length === 0) return;
      try {
        await syncCartToServer(cartItems);
        const q = await fetchCheckoutQuote(shippingCountry, appliedCoupon?.code || '');
        if (!cancelled) setQuote(q);
      } catch {
        if (!cancelled) setQuote(null);   // fall back to the local estimate
      }
    }

    loadQuote();
    return () => { cancelled = true; };
  }, [cartItems, appliedCoupon, shippingCountry]);

  // Render nothing while the session is being checked or the redirect is in
  // flight: a half-drawn checkout that vanishes reads as a crash.
  if (authLoading || !isAuthenticated) return null;

  if (cartItems.length === 0) return null;

  return (
    <div
      style={{
        maxWidth:  'var(--max-width-content)',
        margin:    '0 auto',
        padding:   'calc(72px + var(--spacing-2xl)) var(--spacing-lg) var(--spacing-3xl)',
        minHeight: '100vh',
      }}
    >
      {/* Page header */}
      <div style={{ marginBottom: 'var(--spacing-2xl)' }}>
        <h1 style={{
          fontFamily: 'var(--font-display)',
          fontSize:   'var(--font-size-h1)',
          fontWeight: 600,
          color:      'var(--color-earth-brown)',
          margin:     '0 0 8px',
        }}>
          Checkout
        </h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Lock size={13} color="var(--color-muted-olive)" />
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 13, color: 'var(--color-text-secondary)' }}>
            Secure checkout · SSL encrypted
          </span>
        </div>
      </div>

      {/* Two-column layout */}
      <div style={{
        display:             'grid',
        gridTemplateColumns: '1fr 380px',
        gap:                 'var(--spacing-3xl)',
        alignItems:          'start',
      }}>
        {/* Left: form — wrapped in Stripe Elements provider */}
        <div style={{
          backgroundColor: 'white',
          border:          '1px solid var(--color-border)',
          borderRadius:    'var(--radius-xl)',
          padding:         'var(--spacing-2xl)',
        }}>
          {/*
            Elements provides the Stripe context so useStripe() and useElements()
            work in CheckoutForm and StripeCardInput.
            If stripePromise is null (key not set), Elements renders children
            without Stripe — card payment will fail gracefully with an error message.
          */}
          <Elements stripe={stripePromise} options={ELEMENTS_OPTIONS}>
            <CheckoutForm
              quote={quote}
              applyCredit={applyCredit}
              onApplyCreditChange={setApplyCredit}
            />
          </Elements>
        </div>

        {/* Right: summary — shows the authoritative backend quote */}
        <OrderSummary quote={quote} applyCredit={applyCredit} />
      </div>

      <style>{`
        @media (max-width: 900px) {
          div[style*="gridTemplateColumns"] {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}