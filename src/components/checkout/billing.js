/**
 * src/components/checkout/billing.js
 *
 * Builds the billing address Stripe is given for a card payment.
 *
 * WHY THIS EXISTS. The bank that issued a card holds an address for it, and
 * when a payment arrives it compares the address we send against that one.
 * This checkout used to send Stripe a name and an email and nothing else, so
 * there was never anything for the bank to compare — every Chakancha payment
 * reached the issuer with its address check unanswered, which some banks treat
 * as a reason to refuse. The address was sitting in the shipping step the
 * whole time; it was simply never passed on.
 *
 * Kept out of CheckoutForm.jsx, and free of any React or Stripe import, so it
 * can be run by `node --test` — see __tests__/billing.test.mjs. The rules
 * below are fiddly (which fields may be omitted, what happens to "Other") and
 * every one of them is a way to have a payment refused, so they are tested
 * rather than trusted.
 */

// Imported with its extension: this module is run directly by `node --test`,
// and Node's ESM resolver does not guess at one the way the bundler does.
import { isSendableCountry } from './countries.js';

/**
 * The address to send with a card payment, or undefined when there is none.
 *
 * @param {object} shipping - the checkout's shipping state
 * @param {object} payment  - the checkout's payment state
 * @returns {object|undefined} a Stripe address object, or undefined
 */
export function buildBillingAddress(shipping = {}, payment = {}) {
  //
  // Absent means "same as shipping". The customer has not touched the
  // checkbox, and the checkbox starts out ticked. Only an explicit false —
  // which only unticking it can produce — selects the billing fields.
  //
  const sameAsShipping = payment.billingSameAsShipping !== false;

  const source = sameAsShipping
    ? {
        line1:       shipping.address1,
        line2:       shipping.address2,
        city:        shipping.city,
        state:       shipping.state,
        postal_code: shipping.postalCode,
        country:     shipping.country,
      }
    : {
        line1:       payment.billingAddress1,
        line2:       payment.billingAddress2,
        city:        payment.billingCity,
        state:       payment.billingState,
        postal_code: payment.billingPostalCode,
        country:     payment.billingCountry,
      };

  const address = {};

  //
  // Blank fields are left out rather than sent empty. Stripe accepts a partial
  // address, and the two parts the bank actually checks are the street line
  // and the postal code — an address missing its county still verifies on
  // those. An empty string is not the same as an absent field: sent as "", it
  // reads to the bank as an address that does not match.
  //
  for (const key of ['line1', 'line2', 'city', 'state', 'postal_code']) {
    const value = (source[key] || '').trim();
    if (value) address[key] = value;
  }

  //
  // The country list offers "Other", which is not a country code. Stripe takes
  // only a two-letter ISO code here and refuses the whole payment over a bad
  // one, so an unsendable country is dropped and the rest of the address still
  // goes. Losing the country costs a little verification; sending "Other"
  // would cost the sale.
  //
  if (isSendableCountry(source.country)) {
    address.country = source.country.trim().toUpperCase();
  }

  //
  // Nothing usable. Returning undefined rather than {} keeps the caller from
  // handing Stripe an empty address object, which is not the same thing as
  // declining to send one.
  //
  return Object.keys(address).length > 0 ? address : undefined;
}
