/**
 * validation.test.mjs — the checkout steps advance for every payment method.
 *
 * BUG THIS EXISTS TO PREVENT
 *   validatePayment() exempted PayPal by name and let everything else fall
 *   through to the card rules, which demand a name on card. When the Wise
 *   method was added it was never added to that exemption, so selecting Wise
 *   produced { cardName: 'Required' } — for a field that does not exist on the
 *   Wise panel. The error had nowhere to render, so Continue did nothing at
 *   all: no message, no highlighted field, no way forward. The order could not
 *   be placed and nothing said why.
 *
 * WHAT IS ASSERTED
 *   - every non-card method advances with no fields filled in
 *   - card still requires the name we collect locally
 *   - a method nobody has invented yet advances too, which is the property
 *     that makes this class of bug impossible rather than merely fixed
 *
 * HOW TO RUN
 *   node --test "src/components/checkout/__tests__/*.test.mjs"
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { validatePayment, validateShipping } from '../validation.js';

const COMPLETE_SHIPPING = {
  firstName: 'A', lastName: 'B', email: 'a@b.com',
  address1: '1 Test Rd', city: 'Nairobi', postalCode: '00100', country: 'KE',
};

test('Wise advances with nothing filled in — the reported bug', () => {
  assert.deepEqual(validatePayment({ method: 'wise' }), {});
});

test('PayPal advances with nothing filled in', () => {
  assert.deepEqual(validatePayment({ method: 'paypal' }), {});
});

test('a payment method that does not exist yet still advances', () => {
  // The point of the allow-list: adding a method cannot silently dead-end the
  // button again, because only 'card' is ever asked for card fields.
  assert.deepEqual(validatePayment({ method: 'some-future-rail' }), {});
});

test('card still needs the name we collect locally', () => {
  assert.deepEqual(validatePayment({ method: 'card' }), { cardName: 'Required' });
  assert.deepEqual(validatePayment({ method: 'card', cardName: '   ' }),
                   { cardName: 'Required' });
  assert.deepEqual(validatePayment({ method: 'card', cardName: 'A Buyer' }), {});
});

test('a missing method is treated as not-card and advances', () => {
  // Defensive: the selector always sets one, but an undefined method must not
  // resurrect the dead button.
  assert.deepEqual(validatePayment({}), {});
});

test('shipping validation is unchanged', () => {
  assert.deepEqual(validateShipping(COMPLETE_SHIPPING), {});
  assert.deepEqual(
    validateShipping({ ...COMPLETE_SHIPPING, city: '' }),
    { city: 'Required' },
  );
});

// ── Billing address ───────────────────────────────────────────────────────────
//
// The billing address defaults to the delivery address, so a customer who
// never touches the checkbox must be asked for nothing extra. Only someone who
// says it differs has to fill it in, and then it must be complete: a
// half-filled billing address verifies worse at the bank than none at all.

test('a card customer who never saw the checkbox is asked for nothing extra', () => {
  // The flag is absent, which must read as "same as delivery address".
  assert.deepEqual(validatePayment({ method: 'card', cardName: 'A Buyer' }), {});
});

test('leaving the box ticked asks for nothing extra', () => {
  assert.deepEqual(
    validatePayment({ method: 'card', cardName: 'A Buyer', billingSameAsShipping: true }),
    {},
  );
});

test('unticking the box requires a complete billing address', () => {
  assert.deepEqual(
    validatePayment({ method: 'card', cardName: 'A Buyer', billingSameAsShipping: false }),
    {
      billingAddress1:   'Required',
      billingCity:       'Required',
      billingPostalCode: 'Required',
      billingCountry:    'Required',
    },
  );
});

test('a complete separate billing address advances', () => {
  assert.deepEqual(
    validatePayment({
      method: 'card', cardName: 'A Buyer', billingSameAsShipping: false,
      billingAddress1: '9 Sejong-daero', billingCity: 'Seoul',
      billingPostalCode: '04524', billingCountry: 'KR',
    }),
    {},
  );
});

test('a half-filled billing address does not advance', () => {
  const errs = validatePayment({
    method: 'card', cardName: 'A Buyer', billingSameAsShipping: false,
    billingAddress1: '9 Sejong-daero', billingCity: '   ',
    billingPostalCode: '04524', billingCountry: 'KR',
  });
  assert.deepEqual(errs, { billingCity: 'Required' });
});

test('the billing address is never asked of a method that has no card', () => {
  // PayPal and Wise have no billing fields on screen, so demanding one would
  // dead-end Continue exactly as the cardName bug above did.
  assert.deepEqual(validatePayment({ method: 'paypal', billingSameAsShipping: false }), {});
  assert.deepEqual(validatePayment({ method: 'wise',   billingSameAsShipping: false }), {});
});
