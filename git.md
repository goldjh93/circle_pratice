# git.md

## Purpose

이 문서는 이 프로젝트의 Git 사용 기준과 원격 저장소 연동 준비 절차를 정리한다.

## Current Status

- 기본 브랜치: `main`
- 로컬 저장소: 사용
- 원격 저장소: `https://github.com/goldjh93/circle_pratice.git`
- GitHub MCP: 연결됨
- 한국어 경로 표시: `core.quotepath=false`

## Basic Rules

- GitHub 원격 저장소에는 코드 관련 파일과 최소 운영 문서만 올린다.
- 원본 강의 파일과 녹음 파일은 삭제하거나 덮어쓰기 전에 반드시 확인한다.
- 강의 원본, 녹음, 녹취록, VOC 분석, 비코드 강의 자료는 Git에 포함하지 않는다.
- 코드 실습 결과와 코드 실행에 필요한 설정 파일은 작업 단위별로 커밋한다.
- 실습 주제마다 별도 브랜치를 생성해서 작업한다.
- 커밋 메시지는 한국어로 간결하게 작성한다.
- 큰 구조 변경 전에는 현재 상태를 먼저 커밋한다.
- `.DS_Store`, 에디터 설정, 임시 파일, `강의파일/`, `강의voc/`, 비코드 강의 산출물은 Git에 포함하지 않는다.

## Branch Strategy

기본 브랜치는 `main`으로 유지한다.

실습 작업은 주제별 브랜치에서 진행한다.

권장 브랜치명:

```text
practice/NN회차-YYYY-MM-DD-주제
```

예시:

```text
practice/01회차-2026-06-14-codex-basic
practice/02회차-2026-06-21-voc-analysis
```

기본 작업 흐름:

```bash
git switch main
git pull
git switch -c practice/NN회차-YYYY-MM-DD-주제
```

실습이 끝나면 변경사항을 커밋하고 원격 브랜치로 push한다.

```bash
git status
git add .
git commit -m "practice: NN회차 실습 주제 정리"
git push -u origin practice/NN회차-YYYY-MM-DD-주제
```

`main` 병합은 실습 결과를 확인한 뒤 진행한다.

## Commit Message Format

권장 형식:

```text
유형: 변경 내용
```

권장 유형:

- `docs`: 문서 추가 또는 수정
- `practice`: Codex 코드 실습 추가 또는 수정
- `code`: 코드 추가 또는 수정
- `config`: 코드 실행 설정 추가 또는 수정
- `chore`: 설정, Git 관리, 기타 정리

예시:

```text
docs: AGENTS 운영 지침 초안 정리
practice: 1회차 Codex 실습 코드 추가
config: Python 실행 환경 설정 추가
```

## First Commit

초기 커밋이 필요할 때 실행한다.

```bash
git status
git add AGENTS.md git.md .gitignore
git commit -m "chore: 프로젝트 Git 기본 설정 추가"
```

## Remote Setup

GitHub 등 원격 저장소를 만든 뒤 아래 명령으로 연결한다.

```bash
git remote add origin <remote-url>
git push -u origin main
```

원격 저장소가 이미 연결되어 있는지 확인하려면 다음을 실행한다.

```bash
git remote -v
```

원격 주소를 바꿀 때는 다음을 실행한다.

```bash
git remote set-url origin <remote-url>
```

## GitHub MCP

GitHub MCP는 연결되어 있으며, 대상 저장소는 다음과 같다.

```text
goldjh93/circle_pratice
```

주요 사용 범위:

- 원격 저장소, 브랜치, 커밋 상태 확인
- GitHub 이슈와 PR 관리
- 원격 파일 조회 또는 업데이트
- CI, 리뷰, 협업 흐름 확인

로컬 파일 작업과 일반 커밋은 기본적으로 Git CLI를 사용한다. GitHub MCP는 원격 저장소 상태 확인, 이슈/PR 관리, GitHub 상의 파일 조작이 필요할 때 사용한다.

## Local Settings

한국어 파일명과 폴더명이 Git 출력에서 깨져 보이면 다음 설정을 사용한다.

```bash
git config core.quotepath false
```

## Update Rule

Git 브랜치 전략, 원격 저장소, 커밋 규칙, 제외 파일 기준이 바뀌면 이 문서를 함께 갱신한다.
