# AGENTS.md

This file provides guidance to AI coding agents (Claude Code, Codex, and others) when working with code in this repository.

## What This Is

Catspace is a social media platform for cats — think Myspace but for felines. Built with Angular 22, Firebase/Firestore backend, and deployed at catspace.megankrenbrink.com.

## Commands

```bash
npm start            # Dev server at http://localhost:4200
ng build             # Production build → dist/catspace-2.0
ng test              # Unit tests (Vitest + jsdom, isolated per file so vi.mock of Firebase holds)
npm run e2e          # End-to-end tests (Playwright, ./e2e)
npm run test:rules   # Firestore rules tests (emulator, ./tests/rules; needs Java 21+)
npm run storybook    # Component explorer at http://localhost:6006
```

CI (`.github/workflows/test.yml`) runs `ng test`, `npm run test:rules` then the Playwright e2e tests on every push/PR to `master`, in that order, in one job. `deploy.yml` builds and deploys the app on pushes to `master`; it does not deploy Firestore rules. The e2e run boots a real dev server and hits live Firebase — CI reconstructs `src/environments/firebase-key.ts` from the `FIREBASE_API_KEY` secret first.

## Architecture

**Bootstrapping:** Standalone components only — no NgModules. Entry point is `main.ts` → `bootstrapApplication(AppComponent, appConfig)`. App config and providers live in `app.config.ts`. The app is zoneless (`provideZonelessChangeDetection()`, no zone.js), and Storybook runs zoneless via `experimentalZoneless` in `angular.json`.

**Routing:** Defined in `app.routes.ts` with lazy-loaded pages. Two guards in `src/app/shared/guards/`: `authGuard` (blocks unauthenticated users) and `redirectIfAuthenticatedGuard` (redirects logged-in users away from home). Root redirects to `/home`; `/home` redirects to `/following` if authenticated.

**State management:** Hybrid signals + RxJS. `GlobalStore` (NgRx Signals) at `src/app/shared/state/global.store.ts` holds global `isLoading`. Services expose signals (e.g., `AuthService.currentUserSignal`) and Observables. No traditional NgRx store.

**Data layer:** Firestore via the Firebase JS SDK directly — there is no `@angular/fire`. `src/app/shared/config/firebase.ts` declares three `providedIn: 'root'` injection tokens: `FIREBASE_APP`, `FIRESTORE` and `FIREBASE_AUTH`. Services `inject(FIRESTORE)` / `inject(FIREBASE_AUTH)` and import the modular functions (`collection`, `doc`, `getDoc`, `setDoc`, …) straight from `firebase/firestore` and `firebase/auth`. Users stored at `/users/{uid}`, posts at `/users/{uid}/posts`. Image uploads go to Cloudinary via `MediaService`. Auth is Firebase Auth; `AuthService.user$` wraps `onAuthStateChanged` in an `Observable`.

**i18n:** `@ngx-translate` v18 with JSON files in `src/assets/i18n/` (currently `en.json`, `fr.json`). Config lives in `src/app/shared/config/translate.ts`, which exports `defaultTranslateProviders` and `storybookTranslateProviders` built from `provideTranslateService()` + `provideTranslateHttpLoader()`. `TranslateModule` no longer exists — components import `TranslatePipe` (and `TranslateDirective` if needed).

**Styling:** Tailwind CSS (utility classes) + Angular Material (components/dialogs) + SCSS. Global styles in `src/styles.scss`; component styles use `.scss` files.

**SSR:** Not used — client-side rendering only, no `server.ts`.

## Key Patterns

- **Dialogs:** Feature components like `SignupComponent` and `CreatePostComponent` are opened as Angular Material dialogs, not navigated to as pages.
- **Signal Forms:** Every form (login, signup, edit profile, create post) uses `@angular/forms/signals`: a model `signal()`, `form()` with schema validators, `[formRoot]` on the `<form>` with a `submission.action`, and `[formField]` on each `matInput`. The submit button reads `form().submitting()` for its spinner. Length limits must match `firestore.rules`; profile limits live in `PROFILE_LIMITS` (`src/app/shared/config/profile-limits.ts`).
- **Barrel exports:** `src/app/services/index.ts` and `src/app/shared/index.ts` re-export services and utilities.
- **Models:** TypeScript interfaces for `User` and `Post` live in `src/app/services/models/`. `User` has fields: `id`, `email`, `image`, `handle`, `name`, `description`, `posts[]`, `following[]`, `favorites[]`, `followers[]`, `tags[]`. `Post` has: `id`, `title`, `image`, `description`, `favorites`, `comments[]`, `createdAt?`, `userId?`. Note: `User.posts` and `Post.comments` are unused placeholder fields — real posts are fetched from the `users/{uid}/posts` subcollection via `PostService`, not this array, and no comment feature exists yet. Don't rely on either field. `User.email` is filled only for the signed-in user, from Firebase Auth. Profile docs are public, so never store an email (or other private data) in `users/{uid}`.
- **Mocks:** `src/app/services/mocks/` contains mock data used in tests and Storybook stories.

## Coding Standards

These conventions apply when writing or changing code. (Standalone components, signals, Signal Forms, and `inject()` are already covered above.)

**TypeScript:** Strict type checking. Prefer type inference when the type is obvious. Avoid `any` — use `unknown` when a type is uncertain. Use semicolons and single quotes. Keep comments minimal — favor self-documenting code.

**Angular:** Do NOT set `standalone: true` in `@Component`/`@Directive`/`@Pipe` decorators (it's the default). Lazy-load feature routes. Use the `@unpic/angular` `unpic` directive for images (the established pattern in this codebase — not `NgOptimizedImage`), wrapped in `@defer (on viewport)` for below-the-fold images. Do NOT use `@HostBinding`/`@HostListener` — put host bindings in the `host` object of the decorator instead. Do NOT use `BehaviorSubject` for state — use signals.

**Components:** Use the `input()` and `output()` functions instead of decorators. Use `model()` instead of pairing `input()`/`output()` for two-way `[(prop)]` bindings. Use `computed()` for derived state, `linkedSignal()` for state derived from multiple reactive sources that must stay synchronized. Change detection: every component uses `ChangeDetectionStrategy.OnPush` (Angular 22's default) and sets it explicitly. With zoneless change detection, only signals, template events, `markForCheck()` and the async pipe schedule a render. Keep template state in signals; plain fields changed in async callbacks (subscribe, promises, timers, `FileReader`) won't re-render. Use `class`/`style` bindings instead of `ngClass`/`ngStyle`. Query the DOM with the `viewChild()` signal, not the `@ViewChild` decorator. Prefer inline templates for small components.

**State:** Signals for local component state, `computed()` for derived state. Keep transformations pure. Never `mutate` a signal — use `set` or `update`.

**Templates:** Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`/`*ngFor`/`*ngSwitch`. Use the async pipe for observables. Don't assume globals like `new Date()` are available.

**Forms:** Use Signal Forms (`@angular/forms/signals`) — signal-based state, type-safe field access, schema-based validation. Reactive Forms are no longer used; only reach for them where Signal Forms genuinely can't fit.

**Services:** Design around a single responsibility. Use `@Service()` (Angular 22.1+ shorthand for `@Injectable({ providedIn: 'root' })`) for singletons; keep `@Injectable` only for non-root or multi providers.

**RxJS:** `pipe()` to chain operators, `tap()` for side effects, `catchError()` for error handling, `filter()` to narrow types, `finalize()` for cleanup and ending loading states.

**Accessibility:** Must pass AXE checks and meet WCAG AA minimums — focus management, color contrast, ARIA attributes.

## Angular MCP

The `angular-cli` MCP server (`ng mcp`) is configured in `.mcp.json`. It has no code-generation tool. Use it for:

- `get_best_practices`: load the version-specific coding standards before writing Angular code.
- `search_documentation`: answer Angular API and concept questions from angular.dev.
- `list_projects`: read workspace and project info.
- `run_target`: run `build`, `test`, `e2e` and other targets.
- `devserver_start` / `devserver_stop` / `devserver_wait_for_build`: run and check the dev server.
- `onpush_zoneless_migration`: get a migration plan for OnPush and zoneless.

Scaffold artifacts with the Angular CLI schematics from the shell, for example (paths are relative to `src/app`) `npx ng generate component components/<name> --type=component --change-detection=OnPush` or `npx ng generate service services/<name> --type=service`. Pass `--type` to keep the `.component.ts` / `.service.ts` suffixes this codebase uses. Run migrations with `npx ng generate @angular/core:<migration> --dry-run` first.

## Firebase MCP

The `firebase` MCP server (`firebase-tools mcp --only firestore,auth`) is configured in `.mcp.json`, and `.firebaserc` points it at `catspace-e7621`. That is the only Firebase project, so it is the live one. Run `npx firebase-tools login` once before using it.

Use it to read, not change: `firebase_get_security_rules` and `firebase_validate_security_rules` for Firestore rules, `firestore_get_document` / `firestore_list_documents` / `firestore_query_collection` / `firestore_list_collections` to check real data against the models, `firestore_list_indexes` for query indexes, and `auth_get_users` to check an account. Every tool that creates, updates, deletes or deploys is denied in `.claude/settings.json`. Change live data and rules by hand, never from an agent.

`firestore.rules` (wired up in `firebase.json`) is the source of truth for Firestore security rules: reads are public, and each write is limited to the signed-in user who owns that path. Edit the file, then deploy it yourself with `npx firebase-tools deploy --only firestore:rules`; don't edit rules in the console, or the file and the live rules drift apart. When adding a new Firestore path or field, add a matching rule and a test in `tests/rules/firestore.rules.spec.ts`, or the write will be denied. The rules tests run against the local emulator with a `demo-` project, so they never touch live data.

## Environment & Secrets

Firebase config is split across `src/environments/environment.ts`, `environment.prod.ts`, and `src/environments/firebase-key.ts` (gitignored key file). Never commit actual API keys — the key file is imported separately and excluded from version control.
