import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SOLE_WALL_PRODUCTS,
  THREAD_BOUTIQUE_PRODUCTS,
  addItemToCart,
  getCartSubtotalUsd,
  getCartTotalCount,
  updateCartItemQuantity,
  type CartItem,
} from './storeCatalog';

test('sole district wall has all 6 sneaker slots with valid normalized bounding boxes', () => {
  assert.equal(SOLE_WALL_PRODUCTS.length, 6);
  for (const sneaker of SOLE_WALL_PRODUCTS) {
    assert.ok(sneaker.wallBox.leftPct >= 0 && sneaker.wallBox.leftPct < 100);
    assert.ok(sneaker.wallBox.topPct >= 0 && sneaker.wallBox.topPct < 100);
    assert.ok(sneaker.wallBox.widthPct > 5 && sneaker.wallBox.heightPct > 5);
    assert.ok(sneaker.priceUsd > 0);
    assert.ok(sneaker.sizes.length >= 4);
  }
  assert.equal(THREAD_BOUTIQUE_PRODUCTS.length, 4);
});

test('cart operations add, merge by size, increment/decrement, and compute totals accurately', () => {
  let cart: CartItem[] = [];
  const shoeA = SOLE_WALL_PRODUCTS[0];
  const shoeB = SOLE_WALL_PRODUCTS[1];

  cart = addItemToCart(cart, shoeA, 'US 10');
  cart = addItemToCart(cart, shoeA, 'US 10');
  cart = addItemToCart(cart, shoeB, 'US 9');

  assert.equal(cart.length, 2);
  assert.equal(getCartTotalCount(cart), 3);
  assert.equal(
    getCartSubtotalUsd(cart),
    shoeA.priceUsd * 2 + shoeB.priceUsd
  );

  cart = updateCartItemQuantity(cart, shoeA.id, 'US 10', -2);
  assert.equal(cart.length, 1);
  assert.equal(getCartTotalCount(cart), 1);
  assert.equal(getCartSubtotalUsd(cart), shoeB.priceUsd);
});
