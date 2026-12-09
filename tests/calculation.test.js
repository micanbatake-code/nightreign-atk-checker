'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { calculate, compare, initialState, setEffect, usedSlots } = require('../app');

const fresh = () => initialState().builds[0];
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} ≈ ${expected}`);

test('初期状態は BUILD A、物理100%、全倍率 1.000', () => {
  const { builds, active, ratio } = initialState();
  assert.equal(active, 0);
  assert.equal(ratio, 1);
  for (const build of builds) {
    for (const value of Object.values(calculate(build, ratio))) assert.equal(value.toFixed(3), '1.000');
  }
});

test('夜侵入4体と赤ハル・青ハルの独立乗算', () => {
  const invasion = calculate({ ...fresh(), invasions: 4 }, 1);
  near(invasion.melee, 1.07 ** 4);
  near(invasion.skill, 1.07 ** 4);
  const hal = calculate({ ...fresh(), red: true, blue: true }, 1);
  near(hal.melee, 1.06 ** 2);
  near(hal.skill, 1.06 ** 2 * 1.15 ** 2);
});

test('物理＋4を3個、属性＋2を3個', () => {
  near(calculate({ ...fresh(), p4: 3 }, 1).melee, 1.12 ** 3);
  near(calculate({ ...fresh(), e2: 3 }, 0).skill, 1.10 ** 3);
});

test('同系統、別系統の低い値、別系統の高い値の順に調整', () => {
  const starting = { ...fresh(), p3: 1, e1: 1, e2: 1 };
  assert.deepEqual(setEffect(starting, 'p4', 1), { ...starting, p3: 0, p4: 1 });
  assert.deepEqual(setEffect(starting, 'p4', 2), { ...starting, p3: 0, p4: 2, e1: 0 });
  assert.deepEqual(setEffect(starting, 'p4', 3), { ...fresh(), p4: 3 });

  const reverse = { ...fresh(), p3: 1, p4: 1, e2: 1 };
  assert.deepEqual(setEffect(reverse, 'e1', 1), { ...reverse, e1: 1, e2: 0 });
  assert.deepEqual(setEffect(reverse, 'e1', 2), { ...reverse, p3: 0, e1: 2, e2: 0 });
  assert.deepEqual(setEffect(reverse, 'e1', 3), { ...fresh(), e1: 3 });
});

test('すべての有効な構成と操作で3枠以内、操作値を保持', () => {
  for (let p3 = 0; p3 <= 3; p3++) {
    for (let p4 = 0; p4 <= 3 - p3; p4++) {
      for (let e1 = 0; e1 <= 3 - p3 - p4; e1++) {
        for (let e2 = 0; e2 <= 3 - p3 - p4 - e1; e2++) {
          const slots = { p3, p4, e1, e2 };
          for (const key of Object.keys(slots)) {
            for (let count = 0; count <= 3; count++) {
              const result = setEffect(slots, key, count);
              assert.ok(usedSlots(result) <= 3);
              assert.equal(result[key], count);
              assert.ok(Object.values(result).every(value => value >= 0));
            }
          }
        }
      }
    }
  }
});

test('ビルドの設定は独立し、初期化するたびに新しい設定を作る', () => {
  const { builds } = initialState();
  builds[0].blue = true;
  builds[0] = setEffect(builds[0], 'e1', 3);
  assert.deepEqual(builds[1], fresh());
  assert.deepEqual(initialState().builds, [fresh(), fresh()]);
});

test('3種類の属性割合と近接倍率の独立性', () => {
  const build = { ...fresh(), p3: 1, e1: 1, e2: 1, red: true, invasions: 2 };
  const common = 1.06 * 1.07 ** 2;
  const physical = 1.105;
  const elemental = 1.08 * 1.10;
  for (const ratio of [1, 0.5, 0]) {
    const { melee, skill } = calculate(build, ratio);
    near(melee, common * physical);
    near(skill, common * 1.15 * (physical * ratio + elemental * (1 - ratio)));
  }
});

test('同値判定、相対差、未丸め値での優勢判定', () => {
  assert.deepEqual(compare(1, 1), { winner: null, percent: 0 });
  assert.deepEqual(compare(1, 1 + Number.EPSILON), { winner: null, percent: 0 });
  assert.equal(compare(1.2, 1.4).winner, 1);
  assert.equal(compare(1.4, 1.2).winner, 0);
  near(compare(1.2, 1.4).percent, (1.4 / 1.2 - 1) * 100);
  assert.equal(compare(1, 1.00001).winner, 1);
});
