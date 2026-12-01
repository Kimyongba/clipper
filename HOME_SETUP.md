# 집 컴퓨터에서 실습 이어하기

회사 PC에서 `study` 브랜치에 push한 상태를 집 PC에서 이어받는 방법입니다.

## 1. 처음 받는 경우

```sh
git clone https://github.com/Kimyongba/clipper.git
cd clipper
git checkout study
npm ci
npm run db:migrate:local
npm run db:seed:local
npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다.

## 2. 이미 clone 해 둔 경우

```sh
cd clipper
git checkout study
git status          # pull 전에 반드시 확인
git pull
npm ci
npm run db:migrate:local
npm run dev
```

### `git status`에 커밋 안 된 변경이 있으면

집 PC에 이전에 작업하다 남은 변경이 있으면 `git pull`이 충돌로 멈출 수 있습니다. 실제로 이런 일이 있었습니다. 지우지 말고 먼저 stash로 보관한 뒤 pull 하세요.

```sh
git stash push -u -m "home PC local changes before pull"
git pull
```

- 보관한 내용 보기: `git stash show -p stash@{0}`
- 필요 없으면 삭제: `git stash drop`
- 다시 꺼내기: `git stash pop` (충돌이 날 수 있음)

`db:seed:local`은 로컬 DB의 모든 데이터(예약 포함)를 지우고 다시 채웁니다. 처음이거나 초기화가 필요할 때만 실행하세요.

## 3. 따라오지 않는 것

- **로컬 DB** (`.wrangler/`): gitignore 대상입니다. 회사에서 만든 예약 데이터는 없고, seed로 새로 만듭니다.
- **Claude Code 대화와 rewind 체크포인트**: 회사 PC에만 저장됩니다. 집에서는 새 대화로 시작해야 하며, `claude --resume`으로도 회사 대화는 나오지 않습니다.

## 4. 지금까지 실습한 내용 (rewind)

- Breed 드롭다운(`components/clipper/booking-flow.tsx`)에 `Pit Bull`을 추가하는 실습을 했습니다.
- rewind 코드 복원은 **Edit/Write 같은 파일 편집 도구로 바꾼 내용만** 되돌립니다. Bash 명령(`sed`, `rm` 등)으로 바꾼 파일, DB, 실행 중인 서버는 되돌리지 않습니다.
- 집에서 다시 실습하려면 새 대화에서 Claude에게 "Breed 목록에 견종 하나 추가해줘 (Edit 도구로)"처럼 요청한 뒤 `/rewind`(또는 `Esc` 두 번)에서 그 메시지를 골라 코드 복원을 선택하세요.

## 5. 다시 회사로 돌아갈 때

집에서 작업한 뒤:

```sh
git add -A
git commit -m "wip: practice at home"
git push
```

회사 PC에서는 `git status` 확인 후 `git pull`로 받습니다. 자세한 방법은 [OFFICE_SETUP.md](OFFICE_SETUP.md)를 따르세요.
