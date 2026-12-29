# Kangju Heo - Frontend Engineer Portfolio

허강주의 경력과 문제 해결 사례를 소개하는 포트폴리오입니다.

## Stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS 4
- Vercel Analytics / Speed Insights

## Structure

```text
src/
├── app/
│   ├── page.tsx
│   └── project/[slug]/page.tsx
├── components/
│   ├── About/
│   ├── Experience/
│   ├── Hero/
│   ├── Projects/
│   └── Contacts/
└── data/
    ├── case-studies.ts
    └── profile.ts
```

프로젝트 상세 페이지는 `src/data/case-studies.ts`를 단일 원본으로 사용합니다.

## Development

```bash
pnpm install
pnpm dev
```

로컬 주소는 [http://localhost:3000](http://localhost:3000)입니다.

검사는 `pnpm lint`, `pnpm typecheck`, `pnpm format:check`로 실행하고, Playwright smoke test는 `pnpm exec playwright install chromium`으로 브라우저를 한 번 설치한 뒤 `pnpm test:e2e`로 실행합니다. production build를 만들어 띄우므로 별도 서버가 필요 없습니다.
Node와 pnpm 버전은 `package.json`의 `engines`, `packageManager`를 따르며 CI도 같은 값을 읽습니다.
