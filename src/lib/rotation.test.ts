import { describe, test, expect } from '@jest/globals';
import {
  applyDrag,
  applyAutoRotate,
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

describe('applyDrag（縦の傾けの蓄積）', () => {
  test('縦ドラッグがそのまま傾けに加算される', () => {
    const rot = applyDrag({ x: 0, y: 0 }, 0, 100);
    expect(rot.x).toBeCloseTo(100 * DRAG_ROTATE_SPEED);
    expect(rot.y).toBe(0);
  });

  test('複数回のドラッグで 360 度を超えて蓄積され続ける（クランプもラップもされない）', () => {
    let rot = { x: 0, y: 0 };
    // 100px のドラッグを 8 回 = 800px ぶん（8 ラジアン > 2π ≒ 6.28）
    for (let i = 0; i < 8; i++) {
      rot = applyDrag(rot, 0, 100);
    }
    expect(rot.x).toBeCloseTo(800 * DRAG_ROTATE_SPEED);
    expect(rot.x).toBeGreaterThan(Math.PI * 2);
  });

  test('旧クランプ範囲（-0.3〜1.15 ラジアン）を超えてもそのまま蓄積される', () => {
    // 上限 1.15 を超えるドラッグ
    const over = applyDrag({ x: 0, y: 0 }, 0, 200);
    expect(over.x).toBeCloseTo(200 * DRAG_ROTATE_SPEED);
    expect(over.x).toBeGreaterThan(1.15);
    // 下限 -0.3 を下回るドラッグ
    const under = applyDrag({ x: 0, y: 0 }, 0, -200);
    expect(under.x).toBeCloseTo(-200 * DRAG_ROTATE_SPEED);
    expect(under.x).toBeLessThan(-0.3);
  });

  test('裏返し（180 度）を超えた角度もそのまま保持される', () => {
    let rot = { x: 0, y: 0 };
    rot = applyDrag(rot, 0, 400); // 4 ラジアン（約 229 度、裏返った姿勢）
    const after = applyDrag(rot, 0, 0);
    expect(after.x).toBe(rot.x);
    expect(after.x).toBeCloseTo(400 * DRAG_ROTATE_SPEED);
    expect(after.x).toBeGreaterThan(Math.PI);
  });

  test('逆方向のドラッグでは傾けが減る（双方向に回せる）', () => {
    let rot = { x: 0, y: 0 };
    rot = applyDrag(rot, 0, 300);
    rot = applyDrag(rot, 0, -120);
    expect(rot.x).toBeCloseTo(180 * DRAG_ROTATE_SPEED);
  });

  test('負方向にも無制限に蓄積される', () => {
    let rot = { x: 0, y: 0 };
    for (let i = 0; i < 8; i++) {
      rot = applyDrag(rot, 0, -100);
    }
    expect(rot.x).toBeCloseTo(-800 * DRAG_ROTATE_SPEED);
    expect(rot.x).toBeLessThan(-Math.PI * 2);
  });

  test('横と縦は独立に蓄積される', () => {
    const rot = applyDrag({ x: 0, y: 0 }, 150, 250);
    expect(rot.y).toBeCloseTo(150 * DRAG_ROTATE_SPEED);
    expect(rot.x).toBeCloseTo(250 * DRAG_ROTATE_SPEED);
  });
});

describe('applyAutoRotate', () => {
  test('経過時間ぶんだけ横回転が進み、縦の傾けは変わらない', () => {
    const rot = applyAutoRotate({ x: 0.2, y: 1 }, 0.5);
    expect(rot.y).toBeCloseTo(1 + 0.4 * 0.5);
    expect(rot.x).toBe(0.2);
  });

  test('繰り返すと 360 度を超えて回り続ける（縦の傾けは保持される）', () => {
    let rot = { x: 2.5, y: 0 };
    // 1 秒ぶんを 20 回 = 8 ラジアン > 2π
    for (let i = 0; i < 20; i++) {
      rot = applyAutoRotate(rot, 1);
    }
    expect(rot.y).toBeGreaterThan(Math.PI * 2);
    expect(rot.x).toBe(2.5);
  });
});
