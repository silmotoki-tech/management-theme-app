# GitHub Pagesへの公開手順

このアプリはGitHub Actionsで静的ビルドし、GitHub Pagesへ公開する。

## 1. GitHub Actions Secrets

GitHubリポジトリの `Settings` → `Secrets and variables` → `Actions` に、
`.env.local` と同じ値を次の名前で登録する。

- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`

`NEXT_PUBLIC_` の値はビルド後のブラウザ用JavaScriptに含まれる。Firestore
Security RulesとFirebase Authenticationを実際のアクセス制御として使用する。

## 2. GitHub Pages

GitHubリポジトリの `Settings` → `Pages` → `Build and deployment` で、
`Source` を `GitHub Actions` に設定する。

`main` へのpush、またはActions画面からの手動実行で
`.github/workflows/deploy-pages.yml` がビルドとデプロイを行う。

公開URLは次の形式になる。

```text
https://silmotoki-tech.github.io/management-theme-app/
```

## 3. Firebase Authentication

Firebase Consoleの Authentication → Settings → Authorized domains に、
次のドメインを追加する。

```text
silmotoki-tech.github.io
```

追加しない場合、GitHub Pages上でのログインが拒否される。

## 4. ルーティング

GitHub Pagesは任意の動的URLをNext.jsへ処理させるサーバーを持たないため、
FirestoreのテーマIDはクエリパラメーターで渡す。

```text
/themes/detail/?id={themeId}
/themes/edit/?id={themeId}
```
