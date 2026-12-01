# 회사 컴퓨터에서 실습 이어하기

집 PC에서 `study` 브랜치에 push한 상태를 회사 PC에서 이어받는 방법입니다. ([HOME_SETUP.md](HOME_SETUP.md)의 반대 방향)

## 1. 집에서 퇴근(?) 전에

```sh
git status          # 커밋 안 된 변경이 있는지 확인
git add -A
git commit -m "wip: practice at home"
git push
```

push까지 해야 회사 PC에서 받을 수 있습니다. 커밋만 하고 push를 안 하면 GitHub에 올라가지 않습니다.

## 2. 회사 PC에서

```sh
cd clipper
git checkout study
git status          # pull 전에 반드시 확인
git pull
npm ci
npm run db:migrate:local
npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다.

### `git status`에 커밋 안 된 변경이 있으면

회사 PC에 이전에 작업하다 남은 변경이 있으면 `git pull`이 충돌로 멈출 수 있습니다. 집 PC에서 실제로 이런 일이 있었습니다. 지우지 말고 먼저 stash로 보관한 뒤 pull 하세요.

```sh
git stash push -u -m "office PC local changes before pull"
git pull
```

- 보관한 내용 보기: `git stash show -p stash@{0}`
- 필요 없으면 삭제: `git stash drop`
- 다시 꺼내기: `git stash pop` (충돌이 날 수 있음)

## 3. 따라오지 않는 것

- **로컬 DB** (`.wrangler/`): 집에서 만든 예약 데이터는 회사로 오지 않습니다. 회사 DB는 회사에서 쓰던 그대로입니다. 초기화가 필요할 때만 `npm run db:seed:local`을 실행하세요(모든 예약 삭제).
- **Claude Code 대화와 rewind 체크포인트**: 집 PC에만 저장됩니다. 회사에서는 새 대화로 시작하세요.
- **Claude 메모리** (`C:\Users\<사용자>\.claude\projects\...\memory\`): 프로젝트 폴더 밖에 있어서 git에 올라가지 않습니다. 집 PC에서 저장한 메모리는 회사 PC의 Claude가 모릅니다.

## 4. 회사 PC에서 Claude에게 할 일

집 PC에서 저장한 메모리를 회사 PC에도 다시 저장하세요. 회사 PC에서 Claude에게 이렇게 요청합니다.

> 앞으로 Bash로 파일을 수정하지 말고 Edit/Write 도구만 쓰라고 메모리에 저장해줘.

이유: `/rewind`는 Edit/Write 같은 파일 편집 도구로 바꾼 내용만 되돌립니다. `sed`, heredoc, `echo >` 같은 Bash 명령으로 바꾼 파일은 되돌아가지 않습니다.

## 5. 다시 집으로 갈 때

[HOME_SETUP.md](HOME_SETUP.md)를 따릅니다. 회사에서 작업한 뒤 `git add -A` → `git commit` → `git push`, 집에서 `git status` 확인 후 `git pull`.

**요약: 떠나기 전에 push, 도착하면 `git status` 확인 후 pull.**
