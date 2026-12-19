import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAR_EXIT_VIDEO_SRC,
  GARAGE_VEHICLES,
  computeDropPose,
  computeGoLaunchPose,
  createSmokeBurstSeeds,
  formatSlotCounter,
  getNextVehicleIndex,
  getPrevVehicleIndex,
  getTargetVehicleIndex,
  wrapVehicleIndex,
} from './garageState';

test('vehicle index wraps cleanly forward and backward across all 4 vehicles', () => {
  const total = GARAGE_VEHICLES.length;
  assert.equal(total, 4);

  assert.equal(getNextVehicleIndex(0, total), 1);
  assert.equal(getNextVehicleIndex(3, total), 0);

  assert.equal(getPrevVehicleIndex(0, total), 3);
  assert.equal(getPrevVehicleIndex(2, total), 1);

  assert.equal(getTargetVehicleIndex(3, 'next', total), 0);
  assert.equal(getTargetVehicleIndex(0, 'prev', total), 3);
  assert.equal(wrapVehicleIndex(-5, 4), 3);
});

test('ferrari car has the provided exit video configured for GO action and all vehicles have signatures', () => {
  const ferrari = GARAGE_VEHICLES.find((v) => v.id === 'ferrari-f8-tributo');
  assert.ok(ferrari);
  assert.equal(ferrari.goMode, 'video');
  assert.equal(ferrari.goVideoSrc, CAR_EXIT_VIDEO_SRC);

  for (const v of GARAGE_VEHICLES) {
    assert.ok(v.signatureText.length > 0);
    assert.ok(v.goMode);
  }
});

test('slot counter formats 1-indexed padded strings', () => {
  assert.equal(formatSlotCounter(0, 4), '01 / 04');
  assert.equal(formatSlotCounter(3, 4), '04 / 04');
  assert.equal(formatSlotCounter(4, 4), '01 / 04');
});

test('computeDropPose drops from high above down to turntable and triggers impact', () => {
  const start = computeDropPose(0);
  assert.equal(start.yOffsetPct, -95);
  assert.equal(start.hasImpacted, false);
  assert.ok(start.shadowScale < 0.5);

  const midFall = computeDropPose(0.3);
  assert.ok(midFall.yOffsetPct < 0 && midFall.yOffsetPct > -95);
  assert.equal(midFall.hasImpacted, false);

  const impact = computeDropPose(0.65);
  assert.equal(impact.hasImpacted, true);
  assert.ok(impact.scaleY < 1, 'suspension should compress slightly on touchdown');
  assert.ok(impact.scaleX > 1, 'width should subtly squash on touchdown');

  const settled = computeDropPose(1);
  assert.equal(settled.hasImpacted, true);
  assert.ok(Math.abs(settled.yOffsetPct) < 0.01);
  assert.ok(Math.abs(settled.scaleX - 1) < 0.001);
  assert.ok(Math.abs(settled.scaleY - 1) < 0.001);
});

test('computeGoLaunchPose animates ground vehicles outward and helicopter upward', () => {
  const bikeEnd = computeGoLaunchPose('launch-ride', 1);
  assert.ok(bikeEnd.xOffsetPct > 100);
  assert.equal(bikeEnd.opacity, 0);

  const heliMid = computeGoLaunchPose('launch-liftoff', 0.6);
  assert.ok(heliMid.yOffsetPct < -10);

  const heliEnd = computeGoLaunchPose('launch-liftoff', 1);
  assert.ok(heliEnd.yOffsetPct < -100);
  assert.equal(heliEnd.opacity, 0);
});

test('createSmokeBurstSeeds creates outward radial plumes around turntable origin', () => {
  let step = 0;
  const deterministicRand = () => {
    step = (step + 0.37) % 1;
    return step;
  };

  const seeds = createSmokeBurstSeeds(24, 500, 620, 300, deterministicRand);
  assert.equal(seeds.length, 24);

  const leftCount = seeds.filter((p) => p.vx < 0).length;
  const rightCount = seeds.filter((p) => p.vx > 0).length;
  assert.equal(leftCount, 12);
  assert.equal(rightCount, 12);

  for (const p of seeds) {
    assert.ok(p.vy < 0, 'smoke plumes should rise upward while spreading');
    assert.ok(p.maxRadius > p.radius);
    assert.ok(p.alpha > 0 && p.alpha <= 0.75);
  }
});
