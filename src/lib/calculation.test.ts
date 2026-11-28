import { Calculation} from "./calculation";
import type { Item} from "../hooks/useCalc";

// 期待値は calculation.ts の実装からではなく、幾何式から独立に算出した値。
// 基準寸法はアプリの初期値（内接円 9.525、素材内接円 9.725、厚み 3.18、R 0.4）。
const base = {
thickness: "3.18",
inscribedcircle: "9.525",
materialIncircle: "9.725",
reliefAngle: "7",
reliefAngle3: "0",
angleLength: "1",
shape: "90",
rSize: "0.4",
};

const S: Item = { value: 90, value2: 90, corner: 4, firstSurface: 45};
const C: Item = { value: 80, value2: 100, corner: 4, firstSurface: 40};
const T: Item = { value: 60, value2: 0, corner: 3, firstSurface: 90};
const W: Item = { value: 80, value2: 160, corner: 6, firstSurface: 80};

function make(overrides: Partial<typeof base> = {}, apexAngle: Item = S): Calculation {
const d = {...base,...overrides};
return new Calculation(
d.thickness,
d.inscribedcircle,
d.materialIncircle,
d.reliefAngle,
d.reliefAngle3,
d.angleLength,
d.shape,
d.rSize,
apexAngle
);
}

describe("三角関数ヘルパー（度数法）", () => {
const calc = make();
it("cos(60°) = 0.5", () => {
expect(calc.cos(60)).toBeCloseTo(0.5);
});
it("sin(30°) = 0.5", () => {
expect(calc.sin(30)).toBeCloseTo(0.5);
});
it("tan(45°) = 1", () => {
expect(calc.tan(45)).toBeCloseTo(1);
});
});

describe("reliefAngle（2番角仕上げ寸法）", () => {
it("内接円 ÷ 2 × cos(逃げ角) = 4.727mm（逃げ角7°）", () => {
expect(make().reliefAngle()).toBe("4.727mm");
});
it("逃げ角90°以上はエラーメッセージ", () => {
expect(make({ reliefAngle: "90"}).reliefAngle()).toBe("最大値を超えています。");
});
});

describe("reliefAngle3（3番角仕上げ代）", () => {
it("(内接円÷2 + ランド幅 × (tan(3番角) − tan(逃げ角))) × cos(3番角) = 4.740mm", () => {
expect(make({ reliefAngle3: "15"}).reliefAngle3()).toBe("4.740mm");
});
it("ランド幅が厚み以上ならエラーメッセージ", () => {
expect(make({ reliefAngle3: "15", thickness: "1", angleLength: "1"}).reliefAngle3()).toBe(
"ランド幅が厚みよりも大きいです。"
);
});
});

describe("materialNegaHit（素材ネガ当たり）", () => {
it("逃げ角あり: 素材内接円÷2 × cos(逃げ角) + 厚み × sin(逃げ角) = 5.214mm", () => {
expect(make().materialNegaHit()).toBe("5.214mm");
});
it("逃げ角0・3番角あり: 3番角で計算 = 5.520mm", () => {
expect(make({ reliefAngle: "0", reliefAngle3: "15"}).materialNegaHit()).toBe("5.520mm");
});
it("逃げ角・3番角とも0: 内接円 ÷ 2 = 4.763mm", () => {
expect(make({ reliefAngle: "0"}).materialNegaHit()).toBe("4.763mm");
});
});

describe("materialPosiHit（素材ポジ当たり）", () => {
it("逃げ角あり: 素材内接円÷2 × cos(逃げ角) = 4.826mm", () => {
expect(make().materialPosiHit()).toBe("4.826mm");
});
it("逃げ角0・3番角あり: 3番角で計算 = 4.697mm", () => {
expect(make({ reliefAngle: "0", reliefAngle3: "15"}).materialPosiHit()).toBe("4.697mm");
});
it("逃げ角・3番角とも0: 内接円 ÷ 2 = 4.763mm", () => {
expect(make({ reliefAngle: "0"}).materialPosiHit()).toBe("4.763mm");
});
});

describe("processingAngle（B軸加工角度）", () => {
it("S（正方形）: 45° から90°刻み", () => {
expect(make({}, S).processingAngle()).toBe(" 1面: 45°  2面: 135°  3面: 225°  4面: 315° ");
});
it("C（菱形80°/100°）: 外角100°/80°を交互に加算", () => {
expect(make({ shape: "80"}, C).processingAngle()).toBe(" 1面: 40°  2面: 140°  3面: 220°  4面: 320° ");
});
it("T（三角形60°）: 外角120°刻み", () => {
expect(make({ shape: "60"}, T).processingAngle()).toBe("1面: 90° 2面: 210° 3面: 330°");
});
it("W（六角80°/160°）: 外角20°/100°を交互に加算", () => {
expect(make({ shape: "80"}, W).processingAngle()).toBe(
" 1面: 80°  2面: 100°  3面: 200°  4面: 220°  5面: 320°  6面: 340° "
);
});
it("頂角が未設定なら計算できない", () => {
expect(make({}, { value: 0, value2: 0, corner: 0, firstSurface: 0}).processingAngle()).toBe("計算できません。");
});
});

describe("cornerHeight（頂角コーナー高さ）", () => {
it("S（正方形）: (√2 − 1) × (内接円÷2 − R) = 1.807mm", () => {
expect(make({}, S).cornerHeight()).toBe("1.807mm");
});
it("C（菱形80°）: (1/sin(頂角÷2) − 1) × (内接円÷2 − R) = 2.424mm", () => {
expect(make({ shape: "80"}, C).cornerHeight()).toBe("2.424mm");
});
// 3角形の式「3 ÷ 2 × 内接円 − R」は、4角形の式（内接円からのはみ出し高さ
// (1/sin(頂角÷2) − 1) × (内接円÷2 − R)）と幾何学的な定義が揃っていない疑いがある。
// 4角形と同じ定義に揃えると (1/sin30° − 1) × (9.525÷2 − 0.4) = 4.363mm になるが、
// 現行の 13.888mm は三角形の高さそのもの（3/2 × 内接円）から R を引いた値であり、
// どちらが加工現場の定義として正しいかは実機側の確認が必要なため、現行値を固定する。
it("T（三角形）: 現行仕様の値 13.888mm を固定する（式の整合性は要確認）", () => {
expect(make({ shape: "60"}, T).cornerHeight()).toBe("13.888mm");
});
it("W（六角）は計算対象外", () => {
expect(make({ shape: "80"}, W).cornerHeight()).toBe("計算できません。");
});
});

describe("cornerHeight2（第2頂角のコーナー高さ）", () => {
it("S（value2=90°）: cornerHeight と同じ 1.807mm", () => {
expect(make({}, S).cornerHeight2()).toBe("1.807mm");
});
});
