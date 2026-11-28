# 外周研削計算 (peripheral-grinding-calculation)

インサート外周研削盤の加工寸法計算アプリ。公開中。本番: https://perimeter-grinder-calculation.mx244.com/
insertgrind（NC自動生成、別リポ）とは別アプリ。

## 進め方
- 返答・ドキュメント・コメントは日本語
- 方針（2026-11-28 ユーザー指示）: AI駆動開発でリッチに改修していく（3D可視化強化など）
- 計算ロジックの正しさが最優先。計算仕様の変更は都度ユーザーの承認が必要で、テストで検証を厚くする
- 改修はブランチ + PR で進め、CI全通過を確認する
- prodブランチへのマージ（=本番デプロイ）とAWS設定変更は都度承認が必要

## 構成
- React 18 + TypeScript + Vite、MUI 5、Three.js (@react-three/fiber, drei)、p5
- テスト: Jest（`npm run test`）。TypeScript 5.2、ESLint 8 など古い部分がある

## デプロイ
- prodブランチへpush → GitHub Actions (.github/workflows/aws-push-prod.yaml) → S3 `perimeter-grinder-calculation` (us-east-1) へ `dist` をコピー

## 既知の残件
- Dependabot PR #12（postcss-selector-parser）は PR #11 で対応済みのため 2026-11-28 にクローズ済み
- 3角形（T）の cornerHeight 式「3/2 × 内接円 − R」の幾何学的整合性が要確認（修正PRの説明参照。実機側の定義確認待ち）
