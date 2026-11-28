import { describe, test, expect } from '@jest/globals';
import {
  applyDrag,
  applyAutoRotate,
  clampTilt,
  TILT_MIN,
  TILT_MAX,
  DRAG_ROTATE_SPEED,
} from './rotation';

describe('applyDrag（横回転の蓄積）', () => {
  test('横ドラッグがそのまま角度に加算される', () => {
    const rot = applyDrag({ x: 0, y: 0 }, 100, 0);
    expect(rot.y).toBeCloseTo(100 * DRAG_ROTATE_SPEED);
    expect(rot.x).toBe(0);
  });

  test('複数回のドラッグで 360 度を超えて蓄積され続ける（ラップもクランプもされない）', () => {
    let rot = { x: 0, y: 0 };
    // 100px のドラッグを 8 回 = 800px ぶん（8 ラジアン > 2π ≒ 6.28）
    for (let i = 0; i < 8; i++) {
      rot = applyDrag(rot, 100, 0);
    }
    expect(rot.y).toBeCloseTo(800 * DRAG_ROTATE_SPEED);
    expect(rot.y).toBeGreaterThan(Math.PI * 2);
  });

  test('蓄積した角度はそのまま保持され、勝手に 0 や範囲内に戻らない', () => {
    let rot = { x: 0, y: 0 };
    rot = applyDrag(rot, 500, 0); // 5 ラジアン（約 286 度）
    // ドラッグを離した状態（追加のドラッグ量ゼロ）では角度が変わらない
    const after = applyDrag(rot, 0, 0);
    expect(after.y).toBe(rot.y);
    expect(after.y).toBeCloseTo(500 * DRAG_ROTATE_SPEED);
  });

  test('逆方向のドラッグでは角度が減る（双方向に回せる）', () => {
    let rot = { x: 0, y: 0 };
    rot = applyDrag(rot, 300, 0);
    rot = applyDrag(rot, -120, 0);
    expect(rot.y).toBeCloseTo(180 * DRAG_ROTATE_SPEED);
  });

  test('負方向にも無制限に蓄積される', () => {
    let rot = { x: 0, y: 0 };
    for (let i = 0; i < 8; i++) {
      rot = applyDrag(rot, -100, 0);
    }
    expect(rot.y).toBeCloseTo(-800 * DRAG_ROTATE_SPEED);
    expect(rot.y).toBeLessThan(-Math.PI * 2);
  });

  test('引数のオブジェクトを変更しない', () => {
    const rot = { x: 0, y: 0 };
    applyDrag(rot, 100, 50);
    expect(rot).toEqual({ x: 0, y: 0 });
  });
});

describe('applyDrag（傾けのクランプ）', () => {
  test('傾けは上限を超えない', () => {
    const rot = applyDrag({ x: 0, y: 0 }, 0, 10000);
    expect(rot.x).toBe(TILT_MAX);
  });

  test('傾けは下限を下回らない', () => {
    const rot = applyDrag({ x: 0, y: 0 }, 0, -10000);
    expect(rot.x).toBe(TILT_MIN);
  });

  test('範囲内の傾けはそのまま加算される', () => {
    const rot = applyDrag({ x: 0, y: 0 }, 0, 50);
    expect(rot.x).toBeCloseTo(50 * DRAG_ROTATE_SPEED);
  });
});

describe('clampTilt', () => {
  test('範囲内はそのまま、範囲外は端に丸める', () => {
    expect(clampTilt(0.5)).toBe(0.5);
    expect(clampTilt(99)).toBe(TILT_MAX);
    expect(clampTilt(-99)).toBe(TILT_MIN);
  });
});

describe('applyAutoRotate', () => {
  test('経過時間ぶんだけ横回転が進む', () => {
    const rot = applyAutoRotate({ x: 0.2, y: 1 }, 0.5);
    expect(rot.y).toBeCloseTo(1 + 0.4 * 0.5);
    expect(rot.x).toBe(0.2);
  });

  test('繰り返すと 360 度を超えて回り続ける', () => {
    let rot = { x: 0, y: 0 };
    // 1 秒ぶんを 20 回 = 8 ラジアン > 2π
    for (let i = 0; i < 20; i++) {
      rot = applyAutoRotate(rot, 1);
    }
    expect(rot.y).toBeGreaterThan(Math.PI * 2);
  });
});
