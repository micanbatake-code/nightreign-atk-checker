# 開発ルール

- 各タスクの開始時に、移行先リポジトリで次のコマンドを実行し、Git の作成者情報をローカル設定する。

  ```sh
  git config --local user.name micanbatake-code
  git config --local user.email 365357380+micanbatake-code@users.noreply.github.com
  git var GIT_AUTHOR_IDENT
  git var GIT_COMMITTER_IDENT
  ```

- コミット直前に `git var GIT_AUTHOR_IDENT` と `git var GIT_COMMITTER_IDENT` を再実行し、どちらの名前とメールアドレスも指定値と一致することを確認する。
- コミット後、push や PR 作成の前に、送信対象の各コミットに記録された Author と Committer を `git log --format='%h %an <%ae> | %cn <%ce>'` などで確認する。
- 指定の作成者情報と異なるコミットは GitHub に送信しない。不一致を検出した場合は push と PR 作成を停止する。
- ソースコード、ファイル名、画像メタデータ、PR、Issue、コミットメッセージなどに本名や個人メールアドレスを記載しない。
- ユーザーが指定していない既存仕様は変更しない。
- 機能追加や修正時は既存テストを実行する。計算テストは `node --test tests/calculation.test.js` で実行する。
- 公開、マージ、削除などの重要操作はユーザーの承認を得てから実行する。
