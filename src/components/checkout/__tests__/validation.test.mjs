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

// Everything the shipping step now asks for. phone and state joined the list
// when the step became all-required: a parcel with no telephone number cannot
// be rung through, and a US parcel with no state is not addressable.
const COMPLETE_SHIPPING = {
  firstName: 'A', lastName: 'B', email: 'a@b.com', phone: '+12125550147',
  address1: '1 Test Rd', city: 'Austin', state: 'TX',
  postalCode: '73301', country: 'US',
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

test('a complete address passes', () => {
  assert.deepEqual(validateShipping(COMPLETE_SHIPPING), {});
});

test('every field is required except Address 2 and the notes', () => {
  for (const f of ['firstName', 'lastName', 'email', 'phone',
                   'address1', 'city', 'state', 'postalCode', 'country']) {
    const errs = validateShipping({ ...COMPLETE_SHIPPING, [f]: '' });
    assert.ok(errs[f], `${f} should be required`);
  }

  // The two exceptions. address2 is blank for anyone in a house; requiring it
  // would make them type a dash to get past the step.
  assert.deepEqual(validateShipping({ ...COMPLETE_SHIPPING, address2: '' }), {});
  assert.deepEqual(validateShipping({ ...COMPLETE_SHIPPING, notes: '' }), {});
});

test('a name cannot contain numbers', () => {
  assert.equal(
    validateShipping({ ...COMPLETE_SHIPPING, firstName: 'Jane4' }).firstName,
    'A name cannot contain numbers',
  );
  assert.equal(
    validateShipping({ ...COMPLETE_SHIPPING, lastName: 'Omondi9' }).lastName,
    'A name cannot contain numbers',
  );
});

test('real names are not mistaken for bad ones', () => {
  // The rule is "no digits", not "A-Z only", precisely so these pass. A
  // letters-only whitelist rejects them and cannot say which letter offended.
  for (const name of ["O'Brien", 'Ngũgĩ', 'José', 'Nkosi-Mbeki', 'van der Berg']) {
    assert.deepEqual(
      validateShipping({ ...COMPLETE_SHIPPING, lastName: name }), {},
      `${name} should be accepted`,
    );
  }
});

test('an empty name says Required once, not twice', () => {
  // Blank is not "contains a number", so the two rules must not both fire.
  assert.equal(validateShipping({ ...COMPLETE_SHIPPING, firstName: '' }).firstName, 'Required');
});

test('a phone number with nothing after the dialling code is refused', () => {
  // The picker alone cannot catch this: +1 on its own is a valid prefix and
  // an unusable number.
  assert.equal(
    validateShipping({ ...COMPLETE_SHIPPING, phone: '+1' }).phone,
    'Enter a complete phone number',
  );
  assert.deepEqual(validateShipping({ ...COMPLETE_SHIPPING, phone: '+12125550147' }), {});
});

test('choosing Other must say which country', () => {
  // ZZ with nothing typed is an address with a street, a city and no country.
  // The server refuses the same thing; being told here is the difference
  // between fixing a field and a failed checkout.
  const errs = validateShipping({ ...COMPLETE_SHIPPING, country: 'ZZ', state: 'Gyeonggi-do' });
  assert.equal(errs.countryOther, 'Please tell us which country you live in');

  assert.deepEqual(
    validateShipping({
      ...COMPLETE_SHIPPING, country: 'ZZ',
      state: 'Gyeonggi-do', countryOther: 'South Korea',
    }),
    {},
  );
});

test('a country name cannot contain numbers either', () => {
  assert.equal(
    validateShipping({
      ...COMPLETE_SHIPPING, country: 'ZZ',
      state: 'X', countryOther: 'Korea2',
    }).countryOther,
    'A country name cannot contain numbers',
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
