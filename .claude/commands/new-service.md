Generate a new Angular service following this project's patterns.

Arguments: $ARGUMENTS (service name, e.g. "comment" or "tag")

## Steps

1. Generate with the CLI schematic: `npx ng generate service services/<name> --type=service`, then switch `@Injectable` to `@Service()` if the schematic emits it (the Angular MCP server has no generate tool).

2. If the schematic can't run, create `src/app/services/<name>.service.ts` manually:
   ```ts
   import { Service, inject, signal } from '@angular/core';

   @Service()
   export class <Name>Service {
     // expose state as signals, not BehaviorSubjects where possible
   }
   ```

3. Add the export to `src/app/services/index.ts` so it's available via the barrel.

4. Consider the data layer:
   - If it touches Firestore: `inject(FIRESTORE)` from `shared/config/firebase.ts` (no `@angular/fire`) and follow the pattern in `post.service.ts` or `user.service.ts` — collections at `/users/{uid}/<collection>` or `/users/{uid}`
   - If it manages UI state only: expose signals and keep it simple

5. If the service handles user-visible notifications (success/error toasts), inject `NotificationService` and call it — don't use `alert()` or `console.log`.

6. Show the user the file path and the updated barrel export.

## Conventions
- `@Service()` (root-provided singleton) always — `@Injectable` only for non-root/multi providers
- Expose state as `signal()` or computed signals — not BehaviorSubjects — unless RxJS interop is truly needed
- Inject with `inject()` function — never constructor injection
- Error handling: catch Firestore errors and surface them via `NotificationService`
