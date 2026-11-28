// スローアウェイチップ（インサート）の 3D 形状を生成する純粋関数群。
// three.js には依存せず、頂点座標・法線の配列とアウトラインを返す（単体テスト可能にするため）。
//
// 形状の定義（外周研削の実形状に合わせた幾何）:
// - 全ての辺は内接円（半径 = apothem）に接する「接多角形」とする。
//   頂点位置を等角度間隔で置くと、頂角の組み合わせによっては形状が歪むため、
//   辺の法線角を各コーナーの外角（180° − 内角）ずつ進めて頂点を決める。
// - 各コーナーは半径 R の円弧で結ぶ。円弧の中心は、そのコーナーを挟む2辺から
//   それぞれ R だけ内側にあり、二等分線上で中心から (apothem − R) / cos(外角/2) の位置。
// - 上面（すくい面側）が内接円サイズで、下面は逃げ角の分だけ内接円が小さい
//   （apothem − 厚み × tan(逃げ角)）テーパー形状とする。
//   ポジティブインサートの実形状どおり、切れ刃のある上面が大きく、下面へ向かって窄まる。

export type InsertGeometryData = {
  // 三角形ごとの頂点座標 (x, y, z) × 3頂点（非インデックス）
  positions: number[];
  // 頂点法線（面法線と同一。フラットシェーディング用）
  normals: number[];
  // 下面・上面のアウトライン点列 (x, z)。検証・テスト用
  outlineBottom: [number, number][];
  outlineTop: [number, number][];
  // アウトライン（上面・下面とも）の最大半径（コーナーRの外端までの距離）
  maxRadius: number;
};

const DEG = Math.PI / 180;

// 角数と第1・第2頂角（°）から、各コーナーの内角（°）の並びを返す。
// 三角形は全コーナーが第1頂角（正三角形）。4・6角形は第1・第2頂角が交互。
export function cornerAnglesFor(corner: number, apexDeg: number, apex2Deg: number): number[] {
  if (corner === 3) return [apexDeg, apexDeg, apexDeg];
  if (corner === 4) return [apexDeg, apex2Deg, apexDeg, apex2Deg];
  if (corner === 6) return [apexDeg, apex2Deg, apexDeg, apex2Deg, apexDeg, apex2Deg];
  return [];
}

// 指定した apothem（内接円半径）とコーナー内角列に対する、1周分のアウトライン点列 (x, z) を返す。
// 点列は atan2(z, x) の増加方向（反時計回り）に並ぶ。
function outlinePoints(apothem: number, anglesDeg: number[], cornerRadius: number): [number, number][] {
  const n = anglesDeg.length;
  const r = Math.min(Math.max(cornerRadius, 0), apothem * 0.9);
  // gaps[k] = コーナー k の外角（ラジアン）。辺の法線角はコーナーを1つ進むごとに外角ぶん回る。
  const gaps = anglesDeg.map((t) => (180 - t) * DEG);
  // phi[k] = 辺 k の外向き法線角。コーナー k は辺 k-1 と辺 k の間にある。
  const phi: number[] = [0];
  for (let k = 1; k < n; k++) phi.push(phi[k - 1] + gaps[k]);

  const pts: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    const phiPrev = k === 0 ? phi[n - 1] - 2 * Math.PI : phi[k - 1];
    const phiNext = phi[k];
    const halfGap = gaps[k] / 2;
    if (r <= 0) {
      // Rなし: 鋭角コーナーをそのまま頂点にする
      const dist = apothem / Math.cos(halfGap);
      const beta = (phiPrev + phiNext) / 2;
      pts.push([Math.cos(beta) * dist, Math.sin(beta) * dist]);
      continue;
    }
    // コーナー円弧の中心: 二等分線上で、中心から (apothem − r) / cos(外角/2)
    const centerDist = (apothem - r) / Math.cos(halfGap);
    const beta = (phiPrev + phiNext) / 2;
    const cx = Math.cos(beta) * centerDist;
    const cz = Math.sin(beta) * centerDist;
    // 円弧は、隣り合う2辺への接点（法線角 phiPrev 方向と phiNext 方向）を結ぶ。
    // 分割数は偶数にして、二等分線方向（円弧の外端＝最大半径の点）を必ずサンプルに含める。
    const steps = Math.max(2, 2 * Math.round(gaps[k] / (Math.PI / 6)));
    for (let s = 0; s <= steps; s++) {
      const a = phiPrev + (gaps[k] * s) / steps;
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  }
  return pts;
}

type V3 = { x: number; y: number; z: number };

// インサート形状（下面アウトラインを上面へ向かって逃げ角分だけ広げた角柱）の三角形列を生成する。
export function buildInsertGeometry(opts: {
  cornerAnglesDeg: number[];
  // 上面（すくい面側）の内接円半径（apothem, mm）
  inscribedRadius: number;
  // コーナーR（mm）
  cornerRadius: number;
  // 厚み（mm）
  thickness: number;
  // 逃げ角（°）
  reliefAngleDeg: number;
}): InsertGeometryData {
  const { cornerAnglesDeg, inscribedRadius, cornerRadius, thickness, reliefAngleDeg } = opts;
  const shrink = thickness * Math.tan(reliefAngleDeg * DEG);
  const bottomApothem = Math.max(inscribedRadius - shrink, 0.1);
  const outlineBottom = outlinePoints(bottomApothem, cornerAnglesDeg, cornerRadius);
  const outlineTop = outlinePoints(inscribedRadius, cornerAnglesDeg, cornerRadius);
  const h = thickness / 2;

  const positions: number[] = [];
  const normals: number[] = [];
  const tri = (a: V3, b: V3, c: V3) => {
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
    const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-12) return; // 面積ゼロの三角形は捨てる
    nx /= len; ny /= len; nz /= len;
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  };

  const B: V3[] = outlineBottom.map(([x, z]) => ({ x, y: -h, z }));
  const T: V3[] = outlineTop.map(([x, z]) => ({ x, y: h, z }));
  const centerB: V3 = { x: 0, y: -h, z: 0 };
  const centerT: V3 = { x: 0, y: h, z: 0 };
  const m = B.length;
  for (let k = 0; k < m; k++) {
    const k2 = (k + 1) % m;
    // 側面（外向きになる巻き方向）
    tri(B[k], T[k2], B[k2]);
    tri(B[k], T[k], T[k2]);
    // 上面ファン（法線 +Y）
    tri(centerT, T[k2], T[k]);
    // 下面ファン（法線 −Y）
    tri(centerB, B[k], B[k2]);
  }

  const maxRadius = [...outlineBottom, ...outlineTop].reduce(
    (acc, [x, z]) => Math.max(acc, Math.hypot(x, z)),
    0,
  );
  return { positions, normals, outlineBottom, outlineTop, maxRadius };
}
