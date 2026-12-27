'use client';

/**
 * src/components/checkout/PaymentForm.jsx
 *
 * What changed from the previous version:
 *  - Card method now uses StripeCardInput (<CardElement />) instead of
 *    raw card number / expiry / CVV inputs — this is PCI compliant.
 *    Stripe's hosted iframe handles the card data; it never touches your JS.
 *  - validatePayment() in CheckoutForm.jsx must now check for cardName only
 *    (Stripe's CardElement validates the card number / expiry / CVV internally
 *    and returns errors through stripe.confirmCardPayment()).
 *  - cardFocused state added for the Stripe CardElement focus ring.
 *  - PayPal section unchanged.
 *  - Apostrophe syntax error in security note fixed (double-quoted string).
 */

import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { Input }          from '@/components/ui/Input';
import { StripeCardInput } from './StripeCardInput';
import { WiseMark } from '@/components/common/WiseMark';
import { COUNTRIES } from './countries';
import api from '@/lib/api/client';
import { ENDPOINTS } from '@/lib/api/endpoints';

export function PaymentForm({ data, onChange, errors = {}, wiseAvailable = false }) {
  const [method,      setMethod]      = useState(data.method || 'card');
  const [cardFocused, setCardFocused] = useState(false);

  //
  // Ask the shop directly which rails it can take.
  //
  // This used to ride on the price quote, which tied it to the cart, the
  // country, the coupon and an authenticated request — so a quote that failed
  // for any reason took a payment method down with it, silently. Whether the
  // shop has a Stripe account, a PayPal account or a Wise account has nothing
  // to do with what is in anybody's basket.
  //
  // The answer covers every rail, not just Wise. It used to be read for Wise
  // alone while Card and PayPal were offered unconditionally, so a shop whose
  // Stripe or PayPal credentials were missing let the customer choose the
  // method, fill the form, reach the end and collect a 503 — which is the
  // exact failure the Wise check was added to prevent, two thirds unfixed.
  //
  const [serverMethods, setServerMethods] = useState(null);

  useEffect(() => {
    let alive = true;
    api.get(ENDPOINTS.CHECKOUT.PAYMENT_METHODS)
      .then((payload) => { if (alive) setServerMethods(payload?.methods || []); })
      .catch(() => { /* leave null; the fallbacks below stand */ });
    return () => { alive = false; };
  }, []);

  //
  // Until the answer arrives, card and PayPal are assumed available and Wise
  // follows the quote. Assuming the common rails are up keeps the selector
  // from flickering empty on first paint; a shop that cannot take one of them
  // corrects the assumption a moment later, before anybody has committed.
  //
  const availability = (id, fallback) => {
    if (!serverMethods) return fallback;
    const found = serverMethods.find((entry) => entry.id === id);
    return found ? Boolean(found.available) : fallback;
  };

  //
  // Stripe needs a key on BOTH sides: the secret one on the server to raise
  // the PaymentIntent, and the publishable one in the browser for Elements to
  // confirm the card. The server can only answer for its own half. Without
  // NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY the card field still renders — it just
  // can never be confirmed — so the browser's half is checked here.
  //
  const browserCanConfirmCards = Boolean(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);

  const canUseCard   = availability('card', true) && browserCanConfirmCards;
  const canUsePaypal = availability('paypal', true);
  const canUseWise   = availability('wise', wiseAvailable);

  const offered = [
    canUseCard   && 'card',
    canUsePaypal && 'paypal',
    canUseWise   && 'wise',
  ].filter(Boolean);

  //
  // Selected something the shop cannot take? Move to the first rail it can.
  // Reachable when the answer arrives after first render, or when the shop's
  // configuration changed between visits — a dead selection would otherwise be
  // carried into the review step and refused at the end, after the customer
  // had committed.
  //
  useEffect(() => {
    if (!serverMethods || offered.length === 0) return;
    if (!offered.includes(method)) {
      setMethod(offered[0]);
      onChange({ ...data, method: offered[0] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverMethods, method, offered.join(',')]);

  const update = (key, val) => onChange({ ...data, method, [key]: val });

  //
  // Ticked until the customer unticks it. The flag is absent on a fresh form,
  // and absent has to read as "same as shipping" — the opposite would show a
  // blank billing address form to every customer before they had said
  // anything, and validation.js would then demand they fill it in.
  //
  const billingSame = data.billingSameAsShipping !== false;

  const billingField = (name) => ({
    name,
    id:        name,
    value:     data[name] || '',
    onChange:  (e) => update(name, e.target.value),
    error:     errors[name],
    fullWidth: true,
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-lg)' }}>
      <h3 style={sectionTitle}>Payment</h3>

      {/* ── Method selector ───────────────────────────────────────────────── */}
      {/*
        Wise appears only when the shop has an account to be paid into.
        Wise has no merchant checkout, so the option is nothing but a set of
        details to quote — and with none configured, choosing it would place a
        real order and then show a page that cannot say where to send the
        money. An option that dead-ends after the customer has committed is
        worse than no option.
      */}
      {offered.length === 0 && serverMethods && (
        <p style={{
          fontFamily: 'var(--font-sans)', fontSize: 13.5, margin: 0,
          color: 'var(--color-text-primary)', backgroundColor: 'rgba(224,163,58,0.1)',
          border: '1px solid rgba(224,163,58,0.4)', borderRadius: 'var(--radius-md)',
          padding: 'var(--spacing-md)',
        }}>
          We cannot take a payment online just now. Email contact@chakancha.com and
          we will arrange it with you — your basket is saved.
        </p>
      )}

      <div style={{ display: 'flex', gap: 'var(--spacing-sm)' }}>
        {[
          ...(canUseCard   ? [{ id: 'card',   label: '💳 Card (Visa / MC / Amex)' }] : []),
          ...(canUsePaypal ? [{ id: 'paypal', label: '🅿️ PayPal'                  }] : []),
          //
          // Wise's own wordmark rather than a bank emoji: this names a
          // specific company a customer is choosing to pay through, and a
          // generic icon makes it look like a category rather than a brand
          // they can recognise.
          //
          ...(canUseWise
            ? [{
                id: 'wise',
                label: (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <WiseMark height={13} />
                    transfer
                  </span>
                ),
              }]
            : []),
        ].map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => { setMethod(m.id); onChange({ ...data, method: m.id }); }}
            style={{
              flex:            1,
              padding:         '10px',
              fontFamily:      'var(--font-sans)',
              fontSize:        13,
              fontWeight:      method === m.id ? 600 : 400,
              color:           method === m.id ? 'var(--color-tea-green)' : 'var(--color-text-secondary)',
              backgroundColor: method === m.id ? 'rgba(45,80,22,0.07)' : 'white',
              border:          `1.5px solid ${method === m.id ? 'var(--color-tea-green)' : 'var(--color-border)'}`,
              borderRadius:    'var(--radius-md)',
              cursor:          'pointer',
              transition:      'all var(--transition-fast)',
            }}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* ── Card (Stripe Elements) ────────────────────────────────────────── */}
      {method === 'card' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>

          {/* Accepted cards */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {['Visa', 'Mastercard', 'Amex', 'Discover', 'Diners'].map((brand) => (
              <span
                key={brand}
                style={{
                  backgroundColor: 'var(--color-warm-cream)',
                  border:          '1px solid var(--color-border)',
                  borderRadius:    4,
                  padding:         '2px 8px',
                  fontFamily:      'var(--font-sans)',
                  fontSize:        11,
                  fontWeight:      600,
                  color:           'var(--color-text-secondary)',
                }}
              >
                {brand}
              </span>
            ))}
          </div>

          {/* Stripe CardElement — PCI-compliant hosted input */}
          <div>
            <label style={{
              display:     'block',
              fontFamily:  'var(--font-sans)',
              fontSize:    14,
              fontWeight:  500,
              color:       'var(--color-text-primary)',
              marginBottom: 6,
            }}>
              Card details <span style={{ color: 'var(--color-error)' }}>*</span>
            </label>
            <StripeCardInput
              error={errors.card}
              focused={cardFocused}
            />
            <p style={{ fontFamily: 'var(--font-sans)', fontSize: 12, color: 'var(--color-text-secondary)', margin: '6px 0 0' }}>
              Card number, expiry date, and CVV — all encrypted by Stripe
            </p>
          </div>

          {/* Name on card — the only field we collect directly */}
          <Input
            label="Name on card"
            name="cardName"
            id="cardName"
            type="text"
            value={data.cardName || ''}
            onChange={(e) => update('cardName', e.target.value)}
            placeholder="Jane Omondi"
            error={errors.cardName}
            fullWidth
            required
          />

          {/* ── Billing address ─────────────────────────────────────────────
            The address the card is registered to. The bank compares it
            against its own records, and a payment that arrives without one
            leaves that check unanswered — which some banks refuse over.

            It is almost always the delivery address, so that is the default
            and most customers answer nothing. The question is only here for
            the ones it is wrong for: a gift, a work address, a card
            registered at an old home.
          */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
            <label style={{
              display:    'flex',
              alignItems: 'flex-start',
              gap:        8,
              cursor:     'pointer',
              fontFamily: 'var(--font-sans)',
              fontSize:   14,
              color:      'var(--color-text-primary)',
            }}>
              <input
                type="checkbox"
                name="billingSameAsShipping"
                checked={billingSame}
                onChange={(e) => update('billingSameAsShipping', e.target.checked)}
                style={{ marginTop: 2, cursor: 'pointer' }}
              />
              <span>My billing address is the same as my delivery address</span>
            </label>

            {!billingSame && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
                <p style={{
                  fontFamily: 'var(--font-sans)',
                  fontSize:   13,
                  color:      'var(--color-text-secondary)',
                  margin:     0,
                  lineHeight: 1.5,
                }}>
                  Enter the address your card is registered to — the one your
                  bank has on file. It helps your bank approve the payment.
                </p>

                <Input {...billingField('billingAddress1')} label="Street address" required placeholder="123 Nandi Road" />
                <Input {...billingField('billingAddress2')} label="Apartment, suite, etc." placeholder="Unit 4B" />

                <div style={billingRowStyle}>
                  <Input {...billingField('billingCity')}  label="City" required placeholder="Nairobi" />
                  <Input {...billingField('billingState')} label="County / State" placeholder="Nairobi County" />
                </div>

                <div style={billingRowStyle}>
                  <Input {...billingField('billingPostalCode')} label="Postal code" required placeholder="00100" />

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
                    <label style={billingLabelStyle}>
                      Country <span style={{ color: 'var(--color-error)' }}>*</span>
                    </label>
                    <select
                      name="billingCountry"
                      value={data.billingCountry || ''}
                      onChange={(e) => update('billingCountry', e.target.value)}
                      style={{
                        width:           '100%',
                        padding:         '12px 16px',
                        fontFamily:      'var(--font-sans)',
                        fontSize:        16,
                        color:           data.billingCountry ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                        backgroundColor: 'white',
                        border:          `1.5px solid ${errors.billingCountry ? 'var(--color-error)' : 'var(--color-border)'}`,
                        borderRadius:    'var(--radius-md)',
                        outline:         'none',
                        cursor:          'pointer',
                      }}
                      aria-label="Billing country"
                    >
                      <option value="">Select country…</option>
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>{c.name}</option>
                      ))}
                    </select>
                    {errors.billingCountry && (
                      <p style={{ fontFamily: 'var(--font-sans)', fontSize: 13, color: 'var(--color-error)', margin: 0 }}>
                        {errors.billingCountry}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── PayPal ────────────────────────────────────────────────────────── */}
      {method === 'paypal' && (
        <div
          style={{
            display:         'flex',
            flexDirection:   'column',
            gap:             'var(--spacing-md)',
            padding:         'var(--spacing-lg)',
            backgroundColor: '#FFF8F0',
            border:          '1.5px solid #F5A623',
            borderRadius:    'var(--radius-md)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 28 }}>🅿️</span>
            <div>
              <p style={{ fontFamily: 'var(--font-sans)', fontSize: 15, fontWeight: 600, color: '#003087', margin: '0 0 2px' }}>
                Pay with PayPal
              </p>
              <p style={{ fontFamily: 'var(--font-sans)', fontSize: 13, color: 'var(--color-text-secondary)', margin: 0, lineHeight: 1.5 }}>
                You will be securely redirected to PayPal to complete your payment.
                No PayPal account required — you can pay with any card through PayPal.
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {['Visa', 'Mastercard', 'Amex', 'PayPal Balance'].map((brand) => (
              <span key={brand} style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: 4, padding: '3px 8px', fontFamily: 'var(--font-sans)', fontSize: 11, fontWeight: 600, color: '#4a5568' }}>
                {brand}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Wise transfer ─────────────────────────────────────────────────── */}
      {method === 'wise' && (
        <div
          style={{
            padding:         'var(--spacing-lg)',
            backgroundColor: 'var(--color-warm-cream)',
            border:          '1px solid var(--color-border)',
            borderRadius:    'var(--radius-md)',
            fontFamily:      'var(--font-sans)',
            fontSize:        14,
            color:           'var(--color-text-secondary)',
            lineHeight:      1.6,
          }}
        >
          Place the order and we will show you our Wise account details and a
          reference to quote. Send the transfer from your bank or your own Wise
          account; we confirm it and your order moves to paid. Transfers inside
          Wise usually arrive in minutes, a bank transfer can take a day or two.
        </div>
      )}

      {/* ── Security note ─────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Lock size={13} color="var(--color-muted-olive)" />
        <span style={{ fontFamily: 'var(--font-sans)', fontSize: 12, color: 'var(--color-text-secondary)' }}>
          {method === 'paypal'
            ? "You will be redirected to PayPal's secure checkout. We never see your PayPal credentials."
            : method === 'wise'
            ? 'You pay from your own bank or Wise account — we never see your login or card details.'
            : 'Your card details are encrypted by Stripe and never stored on our servers.'}
        </span>
      </div>
    </div>
  );
}

const sectionTitle = {
  fontFamily: 'var(--font-display)',
  fontSize:   'var(--font-size-h3)',
  fontWeight: 600,
  color:      'var(--color-earth-brown)',
  margin:     0,
};

// Matched to the shipping form's two-column rows so the billing address reads
// as the same kind of form rather than a different one.
const billingRowStyle = {
  display:             'grid',
  gridTemplateColumns: '1fr 1fr',
  gap:                 'var(--spacing-md)',
};

const billingLabelStyle = {
  display:    'block',
  fontSize:   14,
  fontWeight: 500,
  fontFamily: 'var(--font-sans)',
  color:      'var(--color-text-primary)',
};

export default PaymentForm;