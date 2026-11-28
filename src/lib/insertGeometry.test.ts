import { buildInsertGeometry, cornerAnglesFor } from "./insertGeometry";

// 基準寸法はアプリの初期値（内接円 9.525、厚み 3.18、R 0.4、逃げ角 7°）。
const A = 9.525 / 2; // 内接円半径（apothem）
const R = 0.4;
const TK = 3.18;
const RELIEF = 7;

describe("cornerAnglesFor（コーナー内角の並び）", () => {
  it("T（三角形）は全コーナーが第1頂角（正三角形）", () => {
    expect(cornerAnglesFor(3, 60, 0)).toEqual([60, 60, 60]);
  });
  it("S（正方形）は 90/90", () => {
    expect(cornerAnglesFor(4, 90, 90)).toEqual([90, 90, 90, 90]);
  });
  it("C（菱形）は 80/100 交互", () => {
    expect(cornerAnglesFor(4, 80, 100)).toEqual([80, 100, 80, 100]);
  });
  it("W（六角）は 80/160 交互", () => {
    expect(cornerAnglesFor(6, 80, 160)).toEqual([80, 160, 80, 160, 80, 160]);
  });
  it("どの形状も外角の合計が 360°（多角形として閉じる）", () => {
    const all = [
      cornerAnglesFor(3, 60, 0),
      cornerAnglesFor(4, 90, 90),
      cornerAnglesFor(4, 80, 100),
      cornerAnglesFor(4, 55, 125),
      cornerAnglesFor(4, 35, 145),
      cornerAnglesFor(6, 80, 160),
    ];
    for (const angles of all) {
      expect(angles.reduce((s, t) => s + (180 - t), 0)).toBeCloseTo(360);
    }
  });
});

describe("buildInsertGeometry（三角形・基準寸法）", () => {
  const geo = buildInsertGeometry({
    cornerAnglesDeg: cornerAnglesFor(3, 60, 0),
    inscribedRadius: A,
    cornerRadius: R,
    thickness: TK,
    reliefAngleDeg: RELIEF,
  });

  it("上面の最大半径はコーナーR外端 (apothem − R)/cos(外角/2) + R = 9.125mm", () => {
    // 外角 120° → (4.7625 − 0.4)/cos60° + 0.4 = 8.725 + 0.4
    expect(geo.maxRadius).toBeCloseTo(9.125, 3);
  });

  it("上面アウトラインの全点が内接円の外側かつ最大半径以内にある", () => {
    for (const [x, z] of geo.outlineTop) {
      const r = Math.hypot(x, z);
      expect(r).toBeGreaterThanOrEqual(A - 1e-9);
      expect(r).toBeLessThanOrEqual(geo.maxRadius + 1e-9);
    }
  });

  it("3コーナーとも同じ最大半径に達する（正三角形として歪んでいない）", () => {
    const peaks = geo.outlineTop.filter(([x, z]) => Math.hypot(x, z) > geo.maxRadius - 1e-6);
    expect(peaks.length).toBe(3);
  });

  it("下面は逃げ角の分だけ小さく、最大半径が上面より小さい", () => {
    const bottomMax = geo.outlineBottom.reduce((acc, [x, z]) => Math.max(acc, Math.hypot(x, z)), 0);
    const aBottom = A - TK * Math.tan((RELIEF * Math.PI) / 180);
    expect(bottomMax).toBeCloseTo((aBottom - R) / Math.cos(Math.PI / 3) + R, 3);
    expect(bottomMax).toBeLessThan(geo.maxRadius);
  });

  it("y の範囲は厚みの ±1/2", () => {
    const ys: number[] = [];
    for (let i = 1; i < geo.positions.length; i += 3) ys.push(geo.positions[i]);
    expect(Math.min(...ys)).toBeCloseTo(-TK / 2);
    expect(Math.max(...ys)).toBeCloseTo(TK / 2);
  });

  it("法線は上面 +Y・下面 −Y・側面は外向き", () => {
    const p = geo.positions;
    const nrm = geo.normals;
    for (let t = 0; t < p.length; t += 9) {
      const cx = (p[t] + p[t + 3] + p[t + 6]) / 3;
      const cy = (p[t + 1] + p[t + 4] + p[t + 7]) / 3;
      const cz = (p[t + 2] + p[t + 5] + p[t + 8]) / 3;
      const nx = nrm[t], ny = nrm[t + 1], nz = nrm[t + 2];
      if (Math.abs(ny) > 0.999) {
        // 上面・下面ファン: 法線の向きが面の上下と一致する
        expect(Math.sign(ny)).toBe(Math.sign(cy));
      } else {
        // 側面: 法線が外向き（重心の水平方向と内積が正）
        expect(nx * cx + nz * cz).toBeGreaterThan(0);
      }
    }
  });
});

describe("buildInsertGeometry（正方形・菱形）", () => {
  it("S（正方形）の最大半径は (apothem − R)/cos45° + R", () => {
    const geo = buildInsertGeometry({
      cornerAnglesDeg: cornerAnglesFor(4, 90, 90),
      inscribedRadius: A,
      cornerRadius: R,
      thickness: TK,
      reliefAngleDeg: 0,
    });
    expect(geo.maxRadius).toBeCloseTo((A - R) / Math.cos(Math.PI / 4) + R, 3);
  });

  it("C（菱形）は鋭角コーナー（80°）の方が最大半径が大きい", () => {
    const geo = buildInsertGeometry({
      cornerAnglesDeg: cornerAnglesFor(4, 80, 100),
      inscribedRadius: A,
      cornerRadius: R,
      thickness: TK,
      reliefAngleDeg: 0,
    });
    // 80°コーナー: 外角100° → (A − R)/cos50° + R
    expect(geo.maxRadius).toBeCloseTo((A - R) / Math.cos((50 * Math.PI) / 180) + R, 3);
  });

  it("R=0 でも鋭角コーナーの形状が生成できる", () => {
    const geo = buildInsertGeometry({
      cornerAnglesDeg: cornerAnglesFor(3, 60, 0),
      inscribedRadius: A,
      cornerRadius: 0,
      thickness: TK,
      reliefAngleDeg: 0,
    });
    // 鋭角頂点までの距離 = apothem / cos60° = 2 × apothem
    expect(geo.maxRadius).toBeCloseTo(2 * A, 3);
    expect(geo.positions.length).toBeGreaterThan(0);
  });
});
