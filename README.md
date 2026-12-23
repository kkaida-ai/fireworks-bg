# fireworks-bg

Claude Code のチャットの横にパネルを開き、花火を打ち上げ続ける mod です（ターミナル版 Claude Code 用）。

- `/fireworks-bg` … 花火パネルを開く
- `/fireworks-bg off` … 閉じる

## インストール

Claude Code のプロンプトで、次の1行を入力します。

```text
/plugin install fireworks-bg --marketplace kkaida-ai/fireworks-bg
```

インストールすると、どのセッションでも `/fireworks-bg` が使えます。更新は `/plugin marketplace update fireworks-bg`、削除は `/plugin uninstall fireworks-bg` です。

お試しだけなら、リポジトリを clone して `claude --plugin-dir <clone先>` で起動すると、そのセッションの間だけ使えます。

## 動作条件

- ターミナルの Claude Code（デスクトップアプリでは描画されません）
- ウィンドウが狭いと、パネルが開かないことがあります

## 作り方

`hooks/register.tsx` の1ファイルが本体です（約190行）。作り方の解説は Qiita の記事にあります。

## ライセンス

MIT
