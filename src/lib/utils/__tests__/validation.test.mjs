/**
 * validation.test.mjs — the email check that gates the login and signup buttons.
 *
 * WHY THIS EXISTS
 *   isValidEmail sat in this file with no callers for a long time. It is now
 *   what decides whether the Sign-in and Create-account buttons can be
 *   pressed, so loosening it lets dead addresses reach signup, and tightening
 *   it locks real customers out of their own accounts with no way to tell
 *   which address upset it. Neither failure is visible from reading the login
 *   page, so the rule is pinned here.
 *
 *   The regex is deliberately permissive: /^[^\s@]+@[^\s@]+\.[^\s@]+$/. It
 *   catches the typos people actually make and does not try to be RFC 5322.
 *   A stricter one would reject valid addresses and cost signups, which is the
 *   more expensive mistake of the two.
 *
 * NOTE: this is the BROWSER rule, and it is a courtesy. The database
 *   guarantee is CustomUserManager.create_user() in the backend, which is
 *   stricter. See accounts/test_email_required.py there.
 *
 * HOW TO RUN
 *   node --test src/lib/utils/__tests__/validation.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { isValidEmail } from '../validation.js';

// ── Addresses that must be accepted ───────────────────────────────────────────

test('ordinary addresses pass', () => {
  for (const address of [
    'jane@example.com',
    'njeri@gmail.com',
    'associate@iwl.kr',
    'a@b.co',
  ]) {
    assert.equal(isValidEmail(address), true, `${address} should be accepted`);
  }
});

test('addresses that look unusual but are real still pass', () => {
  // Rejecting any of these locks a real customer out of their own account.
  for (const address of [
    'jane.omondi@example.com',
    'jane+tea@example.com',
    'jane_omondi@example.co.uk',
    'jane-omondi@sub.example.com',
    "o'brien@example.com",
    '123@example.com',
  ]) {
    assert.equal(isValidEmail(address), true, `${address} should be accepted`);
  }
});

// ── Addresses that must be refused ────────────────────────────────────────────

test('the typos customers actually make are refused', () => {
  for (const address of [
    'njeri@gmail',          // no top-level domain — the common one
    'njeri.gmail.com',      // no @ at all
    'njeri@',               // no domain
    '@gmail.com',           // no local part
    'njeri @gmail.com',     // a space
    'njeri@gmail .com',
  ]) {
    assert.equal(isValidEmail(address), false, `${address} should be refused`);
  }
});

test('nothing at all is refused rather than crashing', () => {
  assert.equal(isValidEmail(''), false);
  assert.equal(isValidEmail('   '), false, 'spaces are not an address');
  assert.equal(isValidEmail(undefined), false);
  assert.equal(isValidEmail(null), false);
});

test('a bare word is refused', () => {
  // The value that could previously have reached the database.
  assert.equal(isValidEmail('x'), false);
  assert.equal(isValidEmail('admin'), false);
});

// ── The property the buttons depend on ────────────────────────────────────────

test('it returns a real boolean, never a truthy match object', () => {
  // The login and signup buttons read this straight into disabled={...}.
  // A regex match object would be truthy and would quietly disable the gate.
  assert.strictEqual(isValidEmail('jane@example.com'), true);
  assert.strictEqual(isValidEmail('nope'), false);
});
