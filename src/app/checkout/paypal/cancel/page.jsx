'use client';

/**
 * src/app/checkout/paypal/cancel/page.jsx
 * PayPal cancel page — buyer lands here after cancelling on PayPal.
 *
 * The backend sets this as cancel_url when it creates the PayPal order
 * (services/paypal_service.py), so PayPal sends the buyer here instead of
 * back to a page that does not exist.
 *
 * Nothing is captured and nothing is undone here. The PayPal order was
 * created with intent CAPTURE, so money only moves when the success page
 * calls createOrder() and the backend captures it. A buyer who cancels was
 * never charged, and PayPal expires the uncaptured order on its own.
 *
 * The cart is deliberately left intact: cancelling usually means "not with
 * this payment method", not "not at all", so the buyer can go straight back
 * to checkout and pay by card.
 */

import React, { Suspense }         from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { XCircle }                 from 'lucide-react';

function PayPalCancelContent() {
  const router       = useRouter();
  const searchParams = useSearchParams();

  // PayPal appends ?token=PAYPAL_ORDER_ID when it sends the buyer back.
  // Nothing here needs it, but showing it gives support a reference to
  // search for if a buyer gets in touch about an order that never appeared.
  const token = searchParams?.get('token') || '';

  return (
    <div style={{
      minHeight:       '100vh',
      display:         'flex',
      alignItems:      'center',
      justifyContent:  'center',
      padding:         'var(--spacing-lg)',
      backgroundColor: 'var(--color-soft-white)',
    }}>
      <div style={{
        maxWidth:        440,
        width:           '100%',
        backgroundColor: 'white',
        border:          '1px solid var(--color-border)',
        borderRadius:    'var(--radius-xl)',
        padding:         'var(--spacing-2xl)',
        display:         'flex',
        flexDirection:   'column',
        alignItems:      'center',
        gap:             'var(--spacing-lg)',
        textAlign:       'center',
      }}>
        <div style={{
          width:           56,
          height:          56,
          borderRadius:    '50%',
          backgroundColor: 'rgba(0,0,0,0.04)',
          display:         'flex',
          alignItems:      'center',
          justifyContent:  'center',
        }}>
          <XCircle size={28} color="var(--color-text-secondary)" />
        </div>

        <div>
          <h2 style={{
            fontFamily: 'var(--font-display)',
            fontSize:   20,
            fontWeight: 600,
            color:      'var(--color-earth-brown)',
            margin:     '0 0 8px',
          }}>
            Payment cancelled
          </h2>
          <p style={{
            fontFamily: 'var(--font-sans)',
            fontSize:   14,
            color:      'var(--color-text-secondary)',
            margin:     '0 0 var(--spacing-lg)',
            lineHeight: 1.6,
          }}>
            You cancelled the payment at PayPal, so nothing was charged and no
            order was placed. Your basket is exactly as you left it.
          </p>

          <div style={{
            display:        'flex',
            gap:            'var(--spacing-sm)',
            justifyContent: 'center',
            flexWrap:       'wrap',
          }}>
            <button
              type="button"
              onClick={() => router.push('/checkout')}
              style={{
                backgroundColor: 'var(--color-tea-green)', color: 'white',
                border: 'none', borderRadius: 'var(--radius-md)',
                padding: '10px 24px', fontFamily: 'var(--font-sans)',
                fontSize: 14, fontWeight: 600, cursor: 'pointer',
              }}
            >
              Back to checkout
            </button>
            <button
              type="button"
              onClick={() => router.push('/cart')}
              style={{
                backgroundColor: 'transparent', color: 'var(--color-earth-brown)',
                border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)',
                padding: '10px 24px', fontFamily: 'var(--font-sans)',
                fontSize: 14, fontWeight: 600, cursor: 'pointer',
              }}
            >
              View basket
            </button>
          </div>

          {token && (
            <p style={{
              fontFamily: 'var(--font-sans)',
              fontSize:   11,
              color:      'var(--color-text-secondary)',
              opacity:    0.7,
              margin:     'var(--spacing-lg) 0 0',
              wordBreak:  'break-all',
            }}>
              Reference: {token}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PayPalCancelPage() {
  return (
    <Suspense fallback={null}>
      <PayPalCancelContent />
    </Suspense>
  );
}
