/**
 * billing.test.mjs — the address a card payment carries to the bank.
 *
 * WHAT THIS EXISTS TO PREVENT
 *   The checkout sent Stripe a name and an email and no address at all, so
 *   every card payment reached the issuing bank with its address check
 *   unanswered. Some banks refuse a payment on that alone. The address was in
 *   the shipping step the whole time and was simply never passed on.
 *
 *   The rules for passing it on are each a way to have a payment refused:
 *   an empty string reads to the bank as a mismatch rather than as nothing
 *   supplied, and "Other" — a real option in our country list — is not a
 *   country code and makes Stripe reject the payment outright. So they are
 *   tested rather than trusted.
 *
 * HOW TO RUN
 *   node --test "src/components/checkout/__tests__/*.test.mjs"
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { buildBillingAddress } from '../billing.js';
import { isSendableCountry, COUNTRIES, US_STATES } from '../countries.js';

const SHIPPING = {
  firstName: 'Jane', lastName: 'Omondi', email: 'jane@example.com',
  address1: '123 Nandi Road', address2: 'Unit 4B',
  city: 'Nairobi', state: 'Nairobi County',
  postalCode: '00100', country: 'KE',
};

// ── The default: billing is the delivery address ──────────────────────────────

test('a fresh form sends the delivery address — the flag is absent, not false', () => {
  assert.deepEqual(buildBillingAddress(SHIPPING, { method: 'card', cardName: 'Jane Omondi' }), {
    line1:       '123 Nandi Road',
    line2:       'Unit 4B',
    city:        'Nairobi',
    state:       'Nairobi County',
    postal_code: '00100',
    country:     'KE',
  });
});

test('ticking the box explicitly sends the delivery address too', () => {
  const address = buildBillingAddress(SHIPPING, { billingSameAsShipping: true });
  assert.equal(address.line1, '123 Nandi Road');
  assert.equal(address.postal_code, '00100');
});

// ── A separate billing address ────────────────────────────────────────────────

test('unticking the box sends the billing fields, not the delivery address', () => {
  const address = buildBillingAddress(SHIPPING, {
    billingSameAsShipping: false,
    billingAddress1:   '9 Sejong-daero',
    billingCity:       'Seoul',
    billingPostalCode: '04524',
    billingCountry:    'KR',
  });

  assert.deepEqual(address, {
    line1:       '9 Sejong-daero',
    city:        'Seoul',
    postal_code: '04524',
    country:     'KR',
  });
  // The delivery address must not leak through alongside it.
  assert.equal(address.line1.includes('Nandi'), false);
  assert.equal(address.state, undefined);
});

// ── Blank fields are omitted, never sent empty ────────────────────────────────

test('blank optional fields are left out rather than sent as empty strings', () => {
  const address = buildBillingAddress(
    { address1: '1 Test Rd', address2: '', city: 'Nairobi', state: '', postalCode: '00100', country: 'KE' },
    {},
  );

  assert.deepEqual(Object.keys(address).sort(), ['city', 'country', 'line1', 'postal_code']);
  assert.equal('line2' in address, false);
  assert.equal('state' in address, false);
});

test('whitespace-only fields count as blank', () => {
  const address = buildBillingAddress(
    { address1: '  1 Test Rd  ', city: '   ', postalCode: '00100', country: 'KE' },
    {},
  );

  assert.equal(address.line1, '1 Test Rd', 'surrounding spaces are trimmed');
  assert.equal('city' in address, false, 'a field of only spaces is not sent');
});

test('an empty form sends no address at all, not an empty object', () => {
  assert.equal(buildBillingAddress({}, {}), undefined);
  assert.equal(buildBillingAddress(), undefined);
});

// ── "Other" must never reach Stripe ───────────────────────────────────────────

test('country "Other" is dropped but the rest of the address still goes', () => {
  const address = buildBillingAddress({ ...SHIPPING, country: 'Other' }, {});

  assert.equal('country' in address, false, '"Other" is not a country code');
  assert.equal(address.line1, '123 Nandi Road', 'the address is not lost with it');
  assert.equal(address.postal_code, '00100');
});

test('a missing country drops only the country', () => {
  const address = buildBillingAddress({ ...SHIPPING, country: '' }, {});
  assert.equal('country' in address, false);
  assert.equal(address.postal_code, '00100');
});

test('a country code is upper-cased for Stripe', () => {
  assert.equal(buildBillingAddress({ ...SHIPPING, country: 'kr' }, {}).country, 'KR');
});

test('isSendableCountry accepts two letters and nothing else', () => {
  assert.equal(isSendableCountry('KE'), true);
  assert.equal(isSendableCountry('ke'), true);
  assert.equal(isSendableCountry('Other'), false);
  assert.equal(isSendableCountry(''), false);
  assert.equal(isSendableCountry(undefined), false);
  assert.equal(isSendableCountry('KEN'), false);
});

// ── The two-country list ──────────────────────────────────────────────────────
//
// Checkout offers the United States and "Other". "Other" is stored as ZZ --
// the ISO user-assigned code -- so the value stays two characters wide, which
// is what the column and every reader of it expect.

test('ZZ is never sent to Stripe as a country', () => {
  // It is two letters, so a bare /^[A-Za-z]{2}$/ would let it through. Stripe
  // refuses a country it does not recognise and takes the whole payment with
  // it, so this has to be excluded by name.
  assert.equal(isSendableCountry('ZZ'), false);
  assert.equal(isSendableCountry('zz'), false);
});

test('a real country code still is', () => {
  assert.equal(isSendableCountry('US'), true);
});

test('an address in a typed-in country keeps its street and postal code', () => {
  // The country drops out, the rest does not: the bank can still verify the
  // street line and postal code, which is better than sending nothing.
  const address = buildBillingAddress(
    { ...SHIPPING, country: 'ZZ' },
    { billingSameAsShipping: true },
  );
  assert.equal(address.country, undefined);
  assert.equal(address.line1, SHIPPING.address1);
  assert.equal(address.postal_code, SHIPPING.postalCode);
});

test('the country list is the two the shop actually offers', () => {
  assert.deepEqual(COUNTRIES.map((c) => c.code), ['US', 'ZZ']);
});

test('every US state carries a two-letter code', () => {
  assert.ok(US_STATES.length >= 51, 'fifty states plus DC at minimum');
  for (const st of US_STATES) {
    assert.match(st.code, /^[A-Z]{2}$/, `${st.name} has a bad code`);
    assert.ok(st.name.trim().length > 0);
  }
  // Duplicates would show the same state twice in the dropdown.
  assert.equal(new Set(US_STATES.map((s) => s.code)).size, US_STATES.length);
});
