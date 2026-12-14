<p align="center"><img src="docs/icon.png" width="96" alt="231 포스트잇 아이콘"></p>

# 231 포스트잇

3M 포스트잇처럼 생긴 Windows 바탕화면 메모 프로그램입니다. **제작자: Lee Sang Il**

![화면](docs/screenshot.png)

## 주요 기능
- **포스트잇 디자인** — 오른쪽 아래가 살짝 들린 종이 모양, 12가지 색상 + 직접 색 고르기
- **글 + 그림** — Ctrl+V 붙여넣기·끌어놓기·버튼으로 그림 넣기, 모서리 손잡이로 그림 크기 조절
- **서식** — 굵게·기울임·밑줄·취소선·**글자 색**·글머리 기호·체크리스트
- **바탕화면 모드** — 작업표시줄 아이콘을 누르면 모든 메모가 반투명해져 바탕화면처럼 고정되고 클릭이 통과됨 (다시 누르면 편집 모드)
- **설정** — 바탕화면 모드 투명도(0~90%), 다른 창 뒤로 보내기, 새 메모 기본 색, 글꼴(맑은 고딕·손글씨·바탕), 글자 크기, Windows 시작 시 자동 실행
- 메모는 자동 저장 (`%APPDATA%\231 포스트잇\notes`)

## 설치
[Releases](../../releases)에서 `231PostIt_Setup_x.x.x.exe`를 받아 실행하세요. 관리자 권한은 필요 없습니다.
실행 후 작업표시줄 아이콘을 오른쪽 클릭 → **작업 표시줄에 고정**을 해 두면 편합니다.

## 사용법
| 동작 | 방법 |
|---|---|
| 새 메모 | 메모 왼쪽 위 `+`, Ctrl+N, 트레이 메뉴 |
| 색 바꾸기 | 메모 위쪽 ● 버튼 |
| 그림 크기 | 그림 클릭 → 오른쪽 아래 파란 손잡이 끌기 / 오른쪽 클릭 메뉴 |
| 메모 크기 | 메모 오른쪽 아래 모서리 끌기 |
| 항상 위 | 📌 버튼 |
| 글자 색 | 글자를 선택 → 아래 도구줄 **A** 버튼 → 색 선택 (기본색으로 되돌리기 가능) |
| 바탕화면 모드 | 작업표시줄 아이콘 클릭, 트레이 아이콘 클릭, 또는 **실행 중에 프로그램을 다시 실행** |

## 빌드 (개발자용)
```
npm install
npx electron .                                   # 실행
npx electron-builder --win --x64 --dir           # dist/win-unpacked
node build/patch-exe.mjs dist/win-unpacked/231PostIt.exe build/icon.ico 1.0.0
cd build && makensis installer.nsi               # 설치 파일
```
Electron 기반이며, "다른 창 뒤로 보내기"는 [koffi](https://koffi.dev)로 Win32 `SetWindowPos`를 호출합니다.
손글씨 글꼴은 나눔펜 (SIL Open Font License)입니다.
