/**
 * src/store/__tests__/mergeServerCart.test.mjs
 *
 * What happens to the basket when you sign out and sign back in.
 *
 * The rule these pin down: signing out empties the basket in THIS browser
 * and leaves the server's copy alone; signing in folds that copy back in,
 * keeping the LARGER count per item rather than the sum.
 *
 * The sum is the bug worth a test. Two tins, sign out, sign in, four tins is
 * an order the customer never placed, and nothing on the cart page explains
 * where the extra came from -- they would find out when it arrived.
 */

import test   from 'node:test';
import assert from 'node:assert/strict';

import { createCartSlice } from '../slices/cartSlice.js';

// Minimal stand-in for zustand: enough to drive the slice's set/get.
function makeCart(initialItems = []) {
  let state = {};
  const set = (updater) => {
    const patch = typeof updater === 'function' ? updater(state) : updater;
    state = { ...state, ...patch };
  };
  const get = () => state;
  const slice = createCartSlice(set, get);
  // The slice carries its own initial state (cartItems: []) alongside its
  // actions, so the fixture has to be applied AFTER it, not before.
  state = { ...slice, cartItems: initialItems, appliedCoupon: null, giftWrapping: false };
  return { slice, read: () => state };
}

const serverLine = (over = {}) => ({
  quantity: 1,
  selections: {},
  product: {
    id: 'p-nandi-black', name: 'Nandi Black Tea', slug: 'nandi-black-tea',
    price: '18.99', primary_image: '/img/black.jpg',
    category: { name: 'Black' }, kind: 'tea', in_stock: true,
  },
  ...over,
});

const localLine = (over = {}) => ({
  id: 'p-nandi-black', name: 'Nandi Black Tea', slug: 'nandi-black-tea',
  price: 18.99, image: '/img/black.jpg', category: 'Black', kind: 'tea',
  quantity: 1, inStock: true, selections: null,
  ...over,
});

test('an empty basket gets the saved one back', () => {
  const { slice, read } = makeCart([]);
  slice.mergeServerCart([serverLine({ quantity: 3 })]);

  const items = read().cartItems;
  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'p-nandi-black');
  assert.equal(items[0].quantity, 3);
});

test('the same tea in both baskets keeps the LARGER count, never the sum', () => {
  const { slice, read } = makeCart([localLine({ quantity: 2 })]);
  slice.mergeServerCart([serverLine({ quantity: 5 })]);

  const items = read().cartItems;
  assert.equal(items.length, 1, 'one line, not two');
  assert.equal(items[0].quantity, 5);
  assert.notEqual(items[0].quantity, 7, 'adding them would invent tea nobody ordered');
});

test('a bigger local count is not overwritten by a smaller saved one', () => {
  const { slice, read } = makeCart([localLine({ quantity: 6 })]);
  slice.mergeServerCart([serverLine({ quantity: 2 })]);

  assert.equal(read().cartItems[0].quantity, 6);
});

test('nothing the guest just added is thrown away', () => {
  const { slice, read } = makeCart([localLine({ id: 'p-container', name: 'Tea Container' })]);
  slice.mergeServerCart([serverLine()]);

  const ids = read().cartItems.map((i) => i.id).sort();
  assert.deepEqual(ids, ['p-container', 'p-nandi-black']);
});

test('the merged count is still capped at ten', () => {
  const { slice, read } = makeCart([localLine({ quantity: 9 })]);
  slice.mergeServerCart([serverLine({ quantity: 40 })]);

  assert.equal(read().cartItems[0].quantity, 10);
});

test('a recovered line carries every field a freshly added one has', () => {
  const { slice, read } = makeCart([]);
  slice.mergeServerCart([serverLine()]);

  const line = read().cartItems[0];
  // A missing field here shows up later as a blank image, or as a container
  // checkout refuses because it no longer knows it is an accessory.
  for (const field of ['id', 'name', 'slug', 'price', 'image', 'category', 'kind', 'quantity', 'inStock']) {
    assert.ok(line[field] !== undefined, `recovered line is missing ${field}`);
  }
  assert.equal(line.price, 18.99, 'price parsed to a number, not left a string');
  assert.equal(line.image, '/img/black.jpg', 'primary_image accepted as image');
  assert.equal(line.category, 'Black', 'nested category name flattened');
});

test('a bundle keeps its chosen teas and stays a separate line', () => {
  const { slice, read } = makeCart([]);
  slice.mergeServerCart([
    serverLine({
      quantity: 1,
      selections: { teas: ['nandi-gold', 'nandi-black-tea'] },
      product: { ...serverLine().product, id: 'p-bundle', name: 'Two-Tea Bundle' },
    }),
    serverLine({
      quantity: 1,
      selections: { teas: ['nandi-gold', 'nandi-gold'] },
      product: { ...serverLine().product, id: 'p-bundle', name: 'Two-Tea Bundle' },
    }),
  ]);

  const items = read().cartItems;
  assert.equal(items.length, 2, 'two different bundles of one product are two lines');
  // Dropped teas would be refused by CartAddView with a 400 on the next sync.
  assert.deepEqual(items[0].selections.teas, ['nandi-gold', 'nandi-black-tea']);
});

test('an empty saved basket changes nothing', () => {
  const { slice, read } = makeCart([localLine({ quantity: 2 })]);
  slice.mergeServerCart([]);
  assert.equal(read().cartItems[0].quantity, 2);

  slice.mergeServerCart(undefined);
  assert.equal(read().cartItems[0].quantity, 2);
});

test('junk lines are skipped rather than crashing the sign-in', () => {
  const { slice, read } = makeCart([]);
  slice.mergeServerCart([
    { quantity: 2 },                                  // no product
    serverLine({ quantity: 0 }),                      // nothing to add
    serverLine({ quantity: -3 }),                     // nonsense
    { product: { name: 'No id' }, quantity: 1 },      // unusable
  ]);
  assert.equal(read().cartItems.length, 0);
});

test('totals are recomputed, not left stale', () => {
  const { slice, read } = makeCart([]);
  slice.mergeServerCart([serverLine({ quantity: 2 })]);

  const s = read();
  assert.equal(s.cartSubtotal, 37.98, '18.99 x 2');
  assert.equal(s.cartItemCount, 2);
});
