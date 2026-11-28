# peripheral-grinding-calculation

インサート外周研削盤の加工寸法計算アプリ（外周研削計算）。

- 本番: https://perimeter-grinder-calculation.mx244.com
- 計算仕様: [docs/CALCULATION.md](docs/CALCULATION.md)（各計算式・定義・前提。3角形の cornerHeight は「定義確認中・現行式を固定」と明記）
- 開発: `npm run dev` / テスト: `npm test` / lint: `npm run lint` / ビルド: `npm run build`
- CI: PR と main への push で lint・テスト・ビルドを実行（`.github/workflows/ci.yaml`）
- デプロイ: prod ブランチへの push で S3 へ反映し、続けて CloudFront キャッシュを無効化する（`.github/workflows/aws-push-prod.yaml`）
