/**
 * src/components/checkout/countries.js
 *
 * The countries checkout offers, in one place.
 *
 * This list used to live inside ShippingForm.jsx. The billing address form
 * needs exactly the same options — a customer cannot have a billing country
 * the shop does not recognise — and two copies of a list like this drift the
 * moment one of them gains a country.
 *
 * "Other" is a real option here but is NOT a country code. Stripe's address
 * field wants a two-letter ISO code and rejects anything else, so anything
 * sent to Stripe must be filtered through isSendableCountry() below rather
 * than passed straight on.
 */

export const COUNTRIES = [
  { code: 'KE',    name: 'Kenya' },
  { code: 'US',    name: 'United States' },
  { code: 'GB',    name: 'United Kingdom' },
  { code: 'DE',    name: 'Germany' },
  { code: 'FR',    name: 'France' },
  { code: 'JP',    name: 'Japan' },
  { code: 'KR',    name: 'South Korea' },
  { code: 'AU',    name: 'Australia' },
  { code: 'CA',    name: 'Canada' },
  { code: 'NL',    name: 'Netherlands' },
  { code: 'ZA',    name: 'South Africa' },
  { code: 'NG',    name: 'Nigeria' },
  { code: 'UG',    name: 'Uganda' },
  { code: 'TZ',    name: 'Tanzania' },
  { code: 'Other', name: 'Other' },
].sort((a, b) => a.name.localeCompare(b.name));

/**
 * True when a country value can be sent to Stripe as address.country.
 *
 * Only a two-letter code qualifies. "Other", an empty value and anything else
 * are left out of the address entirely — an address missing its country still
 * verifies on the street line and postal code, whereas an address carrying
 * "Other" is refused by Stripe outright and takes the whole payment with it.
 */
export function isSendableCountry(value) {
  return /^[A-Za-z]{2}$/.test((value || '').trim());
}
