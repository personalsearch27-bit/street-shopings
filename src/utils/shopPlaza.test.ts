import test from 'node:test';
import assert from 'node:assert/strict';
import { STREET_SHOPS, getShopHitZoneWidths } from './shopPlaza';

test('all 4 street shops have high-resolution enlarged images and neutral slice definitions', () => {
  assert.equal(STREET_SHOPS.length, 4);
  for (const shop of STREET_SHOPS) {
    assert.ok(/\.(png|jpg|jpeg)$/i.test(shop.enlargedImageSrc));
    assert.ok(/\.(png|jpg|jpeg)$/i.test(shop.neutralSliceSrc));
    assert.ok(shop.neutralSliceEndPct > shop.neutralSliceStartPct);
  }
});

test('shop hit-zone widths sum to 100% in neutral and every hovered state', () => {
  const states = [
    null,
    'thread-theory',
    'sole-district',
    'form-fable',
    'level-up',
  ] as const;

  for (const state of states) {
    const widths = getShopHitZoneWidths(state);
    const total =
      widths['thread-theory'] +
      widths['sole-district'] +
      widths['form-fable'] +
      widths['level-up'];
    assert.ok(Math.abs(total - 100) < 0.01, `Expected 100% for ${state}, got ${total}`);
    if (state !== null) {
      assert.ok(widths[state] >= 35, `Active shop ${state} should be enlarged`);
    }
  }
});
