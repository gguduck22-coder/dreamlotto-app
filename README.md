# 드림로또 조합 보관함 (dreamlotto-web)

로또 6/45 추천 50조합을 보관·채점·분석하는 **순수 정적 웹사이트**입니다.
백엔드 없이 GitHub Pages / 임의의 정적 호스팅(Netlify, Cloudflare Pages 등)에서 바로 동작합니다.

## 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 조합 보관함(메인). 회차 선택, 즐겨찾기·구매 체크, 당첨번호 대조 채점, 내 조합, 세금 계산기, FAQ |
| `guide-probability.html` | 등수별 당첨 확률과 수학적 기대값 |
| `guide-statistics.html` | 출현 빈도·구간·홀짝 분석과 실제 성적표 |
| `guide-tax.html` | 당첨금 세금(22%·33%)과 실수령액 계산 |
| `about.html` / `contact.html` / `privacy.html` / `disclaimer.html` | 애드센스 심사용 신뢰 페이지 4종 |
| `style.css` | 공통 스타일(라이트·다크 모드, 360px~ 반응형) |
| `app.js` | 보관함 동작(localStorage 저장, 채점, 세금 계산) |
| `data.js` | 회차별 50조합과 공식 당첨번호 데이터 |
| `robots.txt` / `sitemap.xml` / `ads.txt` | SEO·애드센스 기술 파일 |
| `404.html` | GitHub Pages 404 페이지 |

## 데이터 갱신 방법

`data.js`의 `rounds` 배열 맨 앞에 새 회차를 추가합니다.

```js
{"round": 1254, "drawDate": "2026-12-12", "combos": [[...6개...], ...50개],
 "winning": null}   // 추첨 후 {"numbers":[6개], "bonus":n, "firstCount":n, "firstAmount":n, "source":"동행복권 공식 발표"}
```

회차가 추가되면 `index.html`의 최근 추첨 결과 카드(번호·당첨금·추첨일)와
`guide-statistics.html`의 성적표도 같은 값으로 고쳐 주세요.

## 로컬 확인

```bash
python3 -m http.server 8000
# http://localhost:8000/
```

## 배포 (GitHub Pages)

1. 저장소 `gguduck22-coder/dreamlotto-app`에 모든 파일을 업로드(main 브랜치).
2. Settings → Pages → Source: `Deploy from a branch`, Branch: `main` / `/ (root)` 저장.
3. `https://gguduck22-coder.github.io/dreamlotto-app/` 에서 확인.
4. 커스텀 도메인을 붙이면 저장소 루트에 `CNAME` 파일(내용: `app.dreamlotto.kr`)을 추가하고 DNS에 CNAME 레코드를 설정합니다.

## 애드센스 승인 후 할 일

- 각 HTML의 `<head>`에 있는 애드센스 스크립트 주석 해제 + `ca-pub-...` 교체
- `ads.txt`의 예시 줄 주석 해제 + 게시자 ID 교체
- (커스텀 도메인 연결 시) 모든 페이지의 `rel="canonical"`, `og:url`, `og:image`, `sitemap.xml` 주소를 새 도메인으로 일괄 변경

## 주의

이 사이트는 동행복권과 무관한 비공식 정보 사이트입니다. 조합은 통계 규칙으로 만든 기록용 세트이며 당첨을 보장하지 않습니다.
