/**
 * src/components/checkout/countries.js
 *
 * Where checkout will ship, and the states it knows.
 *
 * THE LIST IS DELIBERATELY TWO ITEMS LONG. The shop sells into the United
 * States; everywhere else the customer types their own country. A
 * fourteen-country dropdown looked like a shipping policy but was not one --
 * it offered Kenya, Japan and Nigeria as though those were settled, and left
 * every other country to an "Other" option that could not actually be bought
 * with (see OTHER_COUNTRY below).
 */

/**
 * The code stored when the customer chooses "Other".
 *
 * ZZ is the ISO 3166-1 user-assigned code. Using it rather than the literal
 * string "Other" keeps the value two characters wide, which is what the
 * column and every reader of it expect, and makes the typed name the single
 * place the real country lives.
 *
 * THE BUG THIS FIXES. "Other" used to be sent as-is. ShippingAddress.country
 * is CharField(max_length=2) and the order serializer declares the same, so
 * the order came back 400 "Ensure this field has no more than 2 characters".
 * Nobody outside the listed countries could buy anything, and checkout told
 * them nothing about why.
 */
export const OTHER_COUNTRY = 'ZZ';

export const COUNTRIES = [
  { code: 'US',            name: 'United States' },
  { code: OTHER_COUNTRY,   name: 'Other' },
];

/**
 * True when a country value can be sent to Stripe as address.country.
 *
 * Only a real two-letter country code qualifies. ZZ is two letters but is not
 * a country, so it is excluded by name: an address carrying it is refused by
 * Stripe outright and takes the whole payment with it, whereas an address
 * missing its country still verifies on the street line and postal code.
 */
export function isSendableCountry(value) {
  const v = (value || '').trim();
  if (v.toUpperCase() === OTHER_COUNTRY) return false;
  return /^[A-Za-z]{2}$/.test(v);
}

/**
 * The fifty states, plus DC and the inhabited territories.
 *
 * Territories are included because they are United States postal
 * destinations: someone in San Juan or Hagatna selects "United States" and
 * would otherwise find their own home missing from the list.
 */
export const US_STATES = [
  { code: 'AL', name: 'Alabama' },        { code: 'AK', name: 'Alaska' },
  { code: 'AZ', name: 'Arizona' },        { code: 'AR', name: 'Arkansas' },
  { code: 'CA', name: 'California' },     { code: 'CO', name: 'Colorado' },
  { code: 'CT', name: 'Connecticut' },    { code: 'DE', name: 'Delaware' },
  { code: 'DC', name: 'District of Columbia' },
  { code: 'FL', name: 'Florida' },        { code: 'GA', name: 'Georgia' },
  { code: 'HI', name: 'Hawaii' },         { code: 'ID', name: 'Idaho' },
  { code: 'IL', name: 'Illinois' },       { code: 'IN', name: 'Indiana' },
  { code: 'IA', name: 'Iowa' },           { code: 'KS', name: 'Kansas' },
  { code: 'KY', name: 'Kentucky' },       { code: 'LA', name: 'Louisiana' },
  { code: 'ME', name: 'Maine' },          { code: 'MD', name: 'Maryland' },
  { code: 'MA', name: 'Massachusetts' },  { code: 'MI', name: 'Michigan' },
  { code: 'MN', name: 'Minnesota' },      { code: 'MS', name: 'Mississippi' },
  { code: 'MO', name: 'Missouri' },       { code: 'MT', name: 'Montana' },
  { code: 'NE', name: 'Nebraska' },       { code: 'NV', name: 'Nevada' },
  { code: 'NH', name: 'New Hampshire' },  { code: 'NJ', name: 'New Jersey' },
  { code: 'NM', name: 'New Mexico' },     { code: 'NY', name: 'New York' },
  { code: 'NC', name: 'North Carolina' }, { code: 'ND', name: 'North Dakota' },
  { code: 'OH', name: 'Ohio' },           { code: 'OK', name: 'Oklahoma' },
  { code: 'OR', name: 'Oregon' },         { code: 'PA', name: 'Pennsylvania' },
  { code: 'RI', name: 'Rhode Island' },   { code: 'SC', name: 'South Carolina' },
  { code: 'SD', name: 'South Dakota' },   { code: 'TN', name: 'Tennessee' },
  { code: 'TX', name: 'Texas' },          { code: 'UT', name: 'Utah' },
  { code: 'VT', name: 'Vermont' },        { code: 'VA', name: 'Virginia' },
  { code: 'WA', name: 'Washington' },     { code: 'WV', name: 'West Virginia' },
  { code: 'WI', name: 'Wisconsin' },      { code: 'WY', name: 'Wyoming' },
  { code: 'AS', name: 'American Samoa' },
  { code: 'GU', name: 'Guam' },
  { code: 'MP', name: 'Northern Mariana Islands' },
  { code: 'PR', name: 'Puerto Rico' },
  { code: 'VI', name: 'U.S. Virgin Islands' },
];

/** True when the shipping country is the United States. */
export function isUnitedStates(value) {
  return (value || '').trim().toUpperCase() === 'US';
}

/** True when the customer chose "Other" and must name their country. */
export function isOtherCountry(value) {
  return (value || '').trim().toUpperCase() === OTHER_COUNTRY;
}
