// 3Dプレビューの被写体回転の状態管理。
// 横回転（Y軸）はクランプもラップ（-π〜π への丸め）もせず、
// ドラッグ量に応じて無制限に蓄積する。
// これにより 360 度を超えていくらでも回し続けることができ、
// ドラッグを離しても角度はそのまま保持される（勝手に戻らない）。
// 縦の傾け（X軸）だけは、上面が見える範囲にクランプする。

export type Rotation = { x: number; y: number };

// 傾けの範囲（ラジアン）: 奥へ倒す下限 / 手前へ倒す上限（上面が見える範囲に収める）
export const TILT_MIN = -0.3;
export const TILT_MAX = 1.15;

// ドラッグ 1px あたりの回転量（ラジアン）。
// 以前は 0.0075 で、キャンバス幅（約 325px）を端から端までドラッグしても
// 約 140 度しか回らず、実機では「180 度までしか回らない」ように感じられていた。
// 0.01 に上げることで、端から端までのドラッグで約 186 度、
// 2 回のスワイプで全周を超えられる感度にしている。
export const DRAG_ROTATE_SPEED = 0.01;

// 自動回転の速度（ラジアン/秒）。蓄積式なので全周を回り続ける。
export const AUTO_ROTATE_SPEED = 0.4;

export function clampTilt(v: number): number {
  return Math.min(TILT_MAX, Math.max(TILT_MIN, v));
}

// ドラッグ量を回転へ加算した新しい回転を返す（引数のオブジェクトは変更しない）。
// 横（dx）は無制限に蓄積し、縦（dy）は傾け範囲にクランプする。
export function applyDrag(rot: Rotation, dx: number, dy: number): Rotation {
  return {
    x: clampTilt(rot.x + dy * DRAG_ROTATE_SPEED),
    y: rot.y + dx * DRAG_ROTATE_SPEED,
  };
}

// 自動回転: 経過時間ぶんだけ横回転を蓄積する（全周を回り続ける）。
export function applyAutoRotate(rot: Rotation, deltaSec: number): Rotation {
  return { x: rot.x, y: rot.y + AUTO_ROTATE_SPEED * deltaSec };
}
