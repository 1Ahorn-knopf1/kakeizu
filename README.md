# わが家の家系図

個人で使うための家系図アプリです。名前・親族関係・生年月日から、年齢・十二支・和暦（明治〜令和）を自動で出します。

- **ツリー**：家系図。いとこ・母方の親戚まで、夫婦は隣に、子どもは両親の下に並びます
- **年表**：年上の人が上。西暦を動かすと、その年に全員が何歳だったかがわかります
- **カレンダー**：誕生日とできごと
- **できごと・家族グループ**：個人のできごと（入学式など）と「〇〇家」のできごと（家族旅行など）

## データの置き場所（大事）

このリポジトリには**家族の情報を一切入れません**。アプリの画面（プログラム）だけです。

家族の情報は次のどちらか、または両方に保存されます。

1. **使っているブラウザの中**（いつも自動で保存）
2. **自分の GitHub の非公開（Private）リポジトリ**（`保存先・バックアップ` から設定したとき）
   - そのリポジトリだけを読み書きできる Fine-grained トークンを使います
   - トークンはブラウザの中だけに保存され、どこにも送られません（GitHub の API を除く）
   - 公開（Public）リポジトリを指定した場合は保存を拒否します

### データ用の非公開リポジトリとトークンの作り方

1. GitHub で **Private** のリポジトリを作る（例：`kakeizu-data`）
2. <https://github.com/settings/personal-access-tokens/new> を開く
   - Repository access：**Only select repositories** → `kakeizu-data` だけ
   - Repository permissions：**Contents → Read and write**
   - 有効期限は短め（例：90日）がおすすめ
3. アプリの「保存先・バックアップ」にユーザー名・リポジトリ名・トークンを入れる

## 開発

```bash
npm install
npm run dev     # 開発用サーバー
npm test        # テスト（Vitest）
npm run lint    # 静的チェック（oxlint）
npm run build   # 本番用ビルド
```

技術：Vite ＋ React ＋ TypeScript。`main` に push すると GitHub Actions がテスト・ビルドして GitHub Pages に公開します。
