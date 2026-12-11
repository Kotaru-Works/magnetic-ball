# 電磁ボール（磁力ボールアクション・仮）
初回検証：2026-12-12

## 目的
2D見下ろしアクションのコア「敵を撃って磁化→鉄球を起動→連鎖破壊」が気持ちよいかを試遊する。AIによるブラウザゲーム開発の再現性も検証する。

## 基盤
- HTML5 Canvas + 素のJavaScript、ビルド不要。PC・スマホ両対応。
- GitHub: Kotaru-Works/magnetic-ball。developで制作、mainは公開用。段階ごとに検証し、公開への反映を区別する。
- 公開URL: https://kotaru-works.github.io/magnetic-ball/
- ローカル: リポジトリ直下で python -m http.server 8000、http://localhost:8000/ を開く。
- 公開先はGitHub Pagesを試遊用とし、必要に応じて別の静的ホスティングへ移せる構成を維持。
- ゲーム調整数値はparams.json。作品固有の仕様と共通制作規則を混同しない。
- 公開リポジトリのため、秘密情報・非公開資料・無許可素材は登録しない。

## 読む順序
HANDOFF.md → PROGRESS.md → SPEC.md / ROADMAP.md → DECISIONS.md → 実コード。
企画上の正式な根拠は別途管理する原指示書・書庫。矛盾があれば報告し、勝手に解消しない。
