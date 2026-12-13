# Изменения QADAM 0.3.0 → 0.4.0

Сравнение выполнено по содержимому исходных файлов с исходным ZIP третьего этапа. Пути даны от каталога с package.json. Папки зависимостей и результатов сборки в сравнение не входят.

Личный кабинет продолжает раздел «Мои работы». Добавлены траектория, паспорт с источниками навыков, отметки педагога при приёмке и пустой реестр партнёрских проб. Код подбора, базовые данные, схема третьего этапа и настройки Vercel остались прежними. Миграция 004 добавляется отдельно. Пакеты и их версии не изменились.

## Добавлено (14)

- `docs/PARTNER.md`
- `docs/QA.md`
- `scripts/audit-build.mjs`
- `scripts/partner.mjs`
- `src/career/Workspace.tsx`
- `src/career/copy.ts`
- `src/career/workspace.css`
- `src/data/partners.ts`
- `src/data/trials.ts`
- `src/domain/career.ts`
- `src/domain/contacts.ts`
- `supabase/migrations/004_skill_evidence.sql`
- `tests/career.test.mjs`
- `tests/evidence.test.mjs`

## Изменено (31)

- `README.md`
- `docs/ARCHITECTURE.md`
- `docs/CHANGES.md`
- `docs/HACKATHON.md`
- `docs/SUPABASE.md`
- `docs/UPDATE.md`
- `package-lock.json`
- `package.json`
- `src/App.tsx`
- `src/components/Header.tsx`
- `src/components/Panels.tsx`
- `src/components/Trial.tsx`
- `src/data/copy.ts`
- `src/domain/model.ts`
- `src/domain/routes.ts`
- `src/domain/safety.ts`
- `src/domain/storage.ts`
- `src/domain/work.ts`
- `src/pages/Catalog.tsx`
- `src/pages/Results.tsx`
- `src/pages/TaskPage.tsx`
- `src/work/Common.tsx`
- `src/work/Curator.tsx`
- `src/work/Editor.tsx`
- `src/work/Provider.tsx`
- `src/work/Works.tsx`
- `src/work/config.ts`
- `src/work/server.ts`
- `src/work/words.ts`
- `tests/live.test.mjs`
- `tests/ui.test.mjs`

## Удалено (0)

Нет файлов.

## Оставлено без изменений (40)

- `.env.example`
- `.gitignore`
- `docs/RESEARCH.md`
- `docs/THIRD-PARTY.txt`
- `index.html`
- `postcss.config.js`
- `src/assets/art/business.webp`
- `src/assets/art/city.webp`
- `src/assets/art/design.webp`
- `src/assets/art/eco.webp`
- `src/assets/art/education.svg`
- `src/assets/art/engineering.svg`
- `src/assets/art/media.webp`
- `src/assets/art/oral-1280.webp`
- `src/assets/art/oral-640.webp`
- `src/assets/art/tech.webp`
- `src/assets/qadam.svg`
- `src/catalog.css`
- `src/components/Shared.tsx`
- `src/data/art.ts`
- `src/data/catalogCopy.ts`
- `src/data/tasks.ts`
- `src/domain/catalog.ts`
- `src/domain/match.ts`
- `src/fonts.css`
- `src/main.tsx`
- `src/pages/Home.tsx`
- `src/pages/Onboarding.tsx`
- `src/styles.css`
- `src/work/work.css`
- `supabase/schema.sql`
- `tailwind.config.js`
- `tests/database.mjs`
- `tests/db.test.mjs`
- `tests/dom.mjs`
- `tests/domain.test.mjs`
- `tests/work.test.mjs`
- `tsconfig.json`
- `vercel.json`
- `vite.config.ts`
