/**
 * ShippingForm.jsx
 * Step 1 of checkout: shipping address.
 *
 * Everything here is required except "Apartment, suite, etc." and the delivery
 * notes. See validation.js for why those two are the exceptions.
 */

'use client';

import React from 'react';
import PhoneInput from 'react-phone-number-input';
import 'react-phone-number-input/style.css';
import { Input } from '@/components/ui/Input';
import {
  COUNTRIES,
  US_STATES,
  isUnitedStates,
  isOtherCountry,
} from './countries';

export function ShippingForm({ data, onChange, errors = {} }) {
  const field = (name) => ({
    name,
    id:       name,
    value:    data[name] || '',
    onChange: (e) => onChange({ ...data, [name]: e.target.value }),
    error:    errors[name],
    fullWidth: true,
  });

  const set = (patch) => onChange({ ...data, ...patch });

  //
  // A name cannot contain digits, so they cannot be typed in the first place.
  //
  // validation.js checks the same rule, and both are needed: this stops the
  // mistake being made, that one catches a value pasted in or restored from a
  // saved address. Stripping as you type rather than rejecting the keystroke
  // means paste still works -- it just arrives clean.
  //
  const nameField = (name) => ({
    ...field(name),
    onChange: (e) => set({ [name]: e.target.value.replace(/[0-9]/g, '') }),
    inputMode: 'text',
  });

  const usa   = isUnitedStates(data.country);
  const other = isOtherCountry(data.country);

  //
  // Changing country clears what the old one had filled in.
  //
  // State means a different thing on either side of that switch -- a
  // two-letter US code one way, a freely typed province the other -- and
  // carrying "TX" into an address in Seoul would put a state on the label that
  // nobody chose and no form on screen would show.
  //
  const onCountryChange = (value) => {
    set({
      country: value,
      state: '',
      countryOther: isOtherCountry(value) ? (data.countryOther || '') : '',
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
      <h3 style={sectionTitle}>Shipping Address</h3>

      {/* Name row */}
      <div style={rowStyle}>
        <Input {...nameField('firstName')} label="First name" required placeholder="Jane" />
        <Input {...nameField('lastName')}  label="Last name"  required placeholder="Omondi" />
      </div>

      <Input {...field('email')} label="Email address" type="email" required placeholder="jane@gmail.com" />

      {/* Phone — country picker with a flag, then digits only */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <label style={labelStyle} htmlFor="phone">
          Phone number <span style={requiredMark}>*</span>
        </label>
        <div
          style={{
            border: `1.5px solid ${errors.phone ? 'var(--color-error)' : 'var(--color-border)'}`,
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'white',
            padding: '10px 14px',
          }}
        >
          {/*
            PhoneInput keeps the dialling code and the flag in step with each
            other and refuses anything that is not a digit, so "only integers"
            is enforced by the control rather than by a message after the
            fact. It stores E.164 (+12125551234), which is the one format the
            carrier and the SMS gateway both read.

            defaultCountry US because that is where the shop ships; the
            picker still reaches every other country.
          */}
          <PhoneInput
            id="phone"
            international
            defaultCountry="US"
            value={data.phone || ''}
            onChange={(value) => set({ phone: value || '' })}
            placeholder="(212) 555-0147"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? 'shipping-phone-error' : undefined}
          />
        </div>
        {errors.phone && (
          <p id="shipping-phone-error" style={errorTextStyle} role="alert">{errors.phone}</p>
        )}
      </div>

      <Input {...field('address1')} label="Street address" required placeholder="123 Nandi Road" />
      {/* The one optional field on this step besides the notes. */}
      <Input {...field('address2')} label="Apartment, suite, etc. (optional)" placeholder="Unit 4B" />

      {/* Country */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <label style={labelStyle} htmlFor="country">
          Country <span style={requiredMark}>*</span>
        </label>
        <select
          id="country"
          name="country"
          value={data.country || ''}
          onChange={(e) => onCountryChange(e.target.value)}
          style={selectStyle(Boolean(data.country), errors.country)}
          aria-invalid={Boolean(errors.country)}
        >
          <option value="">Select country…</option>
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>{c.name}</option>
          ))}
        </select>
        {errors.country && <p style={errorTextStyle} role="alert">{errors.country}</p>}
      </div>

      {/* Which country, when it is not the United States */}
      {other && (
        <Input
          {...field('countryOther')}
          onChange={(e) => set({ countryOther: e.target.value.replace(/[0-9]/g, '') })}
          label="Which country do you live in?"
          required
          placeholder="South Korea"
        />
      )}

      {/* City + state. State is a list of states for the US, free text elsewhere. */}
      <div style={rowStyle}>
        <Input {...field('city')} label="City" required placeholder="Nairobi" />

        {usa ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
            <label style={labelStyle} htmlFor="state">
              State <span style={requiredMark}>*</span>
            </label>
            <select
              id="state"
              name="state"
              value={data.state || ''}
              onChange={(e) => set({ state: e.target.value })}
              style={selectStyle(Boolean(data.state), errors.state)}
              aria-invalid={Boolean(errors.state)}
            >
              <option value="">Select state…</option>
              {US_STATES.map((st) => (
                <option key={st.code} value={st.code}>{st.name}</option>
              ))}
            </select>
            {errors.state && <p style={errorTextStyle} role="alert">{errors.state}</p>}
          </div>
        ) : (
          <Input
            {...field('state')}
            label="State / Province / County"
            required
            placeholder="Gyeonggi-do"
          />
        )}
      </div>

      <Input {...field('postalCode')} label="Postal code" required placeholder="00100" />

      {/* The only thing on this page nobody has to fill in. */}
      <Input
        {...field('notes')}
        label="Delivery notes (optional)"
        type="textarea"
        rows={2}
        placeholder="Leave at door, ring bell, etc."
      />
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

const rowStyle = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: 'var(--spacing-md)',
};

const labelStyle = {
  display:    'block',
  fontSize:   14,
  fontWeight: 500,
  fontFamily: 'var(--font-sans)',
  color:      'var(--color-text-primary)',
};

const requiredMark = { color: 'var(--color-error)' };

const errorTextStyle = {
  fontFamily: 'var(--font-sans)',
  fontSize:   13,
  color:      'var(--color-error)',
  margin:     0,
};

const selectStyle = (hasValue, hasError) => ({
  width:           '100%',
  padding:         '12px 16px',
  fontFamily:      'var(--font-sans)',
  fontSize:        16,
  color:           hasValue ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
  backgroundColor: 'white',
  border:          `1.5px solid ${hasError ? 'var(--color-error)' : 'var(--color-border)'}`,
  borderRadius:    'var(--radius-md)',
  outline:         'none',
  cursor:          'pointer',
});

export default ShippingForm;
