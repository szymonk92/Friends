# Issues

| # | Title | Status | Depends on | Priority |
|---|---|---|---|---|
| [01](01-graph-layout-and-readability.md) | Network graph: layout, readability, who-knows-whom | done | none | P1 |
| [02](02-graph-pan-vs-scroll.md) | Graph: one-finger pan fights the page ScrollView | done | 01 | P2 |
| [03](03-graph-suggested-connections.md) | Graph: suggest connections from shared stories | done | 01 | P3 |
| [04](04-design-tokens-status-colors.md) | Design tokens: onInk, danger, warn; remove remaining hex literals | done | none | P2 |
| [05](05-fzdialog-migration.md) | Migrate Paper `Dialog` to `FzDialog` | done | none | P2 |
| [06](06-shared-buttons-cards-appbar.md) | Shared PrimaryButton / FzCard / AppBar / EmptyState | done | 04 | P2 |
| [07](07-redesign-old-screens.md) | Redesign remaining old-style screens | done | 04, 05, 06 | P2 |
| [08](08-extraction-wrong-query-key.md) | AI extraction invalidates wrong query key → stale conflicts, duplicate relations | done | none | P1 |
| [09](09-dates-utc-off-by-one.md) | Dates shift one day in UTC+ (Poland): met date, exports, brain-dump diff | done | none | P1 |
| [10](10-cannot-clear-birthday.md) | Birthday / date precision can't be cleared from edit form | done | none | P1 |
| [11](11-birthday-notifications-not-rescheduled.md) | Birthday notifications not rescheduled on edit/delete | done | 10 | P1 |
| [12](12-extraction-uses-deleted-people.md) | AI extraction & review queue include deleted people/stories | done | none | P1 |
| [13](13-secrets-weak-encryption.md) | Secrets: repeating-key XOR encryption; deleted secrets keep ciphertext | done | none | P1 (security) |
| [14](14-deleted-person-leftovers.md) | Deleting a person leaves connections, events, reminders visible | done | none | P2 |
| [15](15-pending-metadata-double-json.md) | Pending extraction metadata JSON-encoded twice | done | none | P2 |
| [16](16-import-export-gaps.md) | Import: no UI refresh, orphan ids; export misses events, CSV escaping | done | 09 | P2 |
| [17](17-gifts-relations-invalidation.md) | Gifts and Relations sections go out of sync | done | none | P2 |
| [18](18-deleted-profile-photo.md) | Deleting current profile photo leaves a broken avatar | done | none | P2 |
| [19](19-home-birthday-badge.md) | Home birthday badge: duplicated logic, leap-day bug, untranslated | done | none | P2 |
| [20](20-ambiguous-new-person-fails.md) | Choosing NEW for an ambiguous name can abort extraction | done | none | P2 |
| [21](21-lint-ignores-ui.md) | ESLint ignores app/, components/, hooks/, store/ | done | none | P2 |
| [22](22-i18n-reminders-and-prod-logging.md) | Reminder text hardcoded English; debug logging in production | done | none | P3 |
| [23](23-small-ux-bugs.md) | Small UX bugs: search story result, timeline multi-person edit | done | none | P3 |
| [24](24-docs-audit-fixes.md) | Fixes found while auditing the docs (mentions, AI rate limit, connection guards, test cleanup) | done | none | P2 |
| [25](25-archive-sql-tests-mutants.md) | Archive screen, real SQL tests, SQL-injection tests, mutation testing | done | none | P2 |
| [26](26-extraction-duplicates.md) | AI extraction duplicates facts and people | done | none | P1 |
| [27](27-party-planner-ignores-allergies.md) | Party planner ignores allergies and diets | done | none | P1 |
| [28](28-privacy-sentry-and-ai-context.md) | Private data reaches Sentry and the AI provider | done | none | P1 |
| [29](29-user-input-silently-lost.md) | User input silently lost | done | none | P1 |
| [30](30-archive-gaps.md) | Archive: hidden connections, duplicates, reminders | done | 25 | P2 |
| [31](31-backup-restore-gaps.md) | Export/import is not a complete backup | done | none | P1 |
| [32](32-database-robustness.md) | Database: phantom user, swallowed errors, foreign keys | done | none | P1 |
| [33](33-secrets-recovery.md) | Secrets: dead ends and the biometric gate | done | none | P2 |
| [34](34-ai-providers.md) | AI providers: retired models, Ollama, errors | done | none | P2 |
| [35](35-conflict-review-does-not-resolve.md) | Conflict review never resolves the old fact | done | 26 | P2 |
| [36](36-notifications-foreground-and-tap.md) | Notifications: foreground display, tap, permission | done | none | P2 |
| [37](37-dependency-alignment.md) | Align dependencies with Expo SDK 58 | done | none | P3 |
| [38](38-do-we-need-me.md) | Stop showing "Me" as a person | in-progress | none | P2 |
| [39](39-languages-and-scripts.md) | Full support for other languages and scripts | in-progress | none | P1 |
| [40](40-device-check-audit-fixes.md) | Check the audit fixes on both phones | todo | none | P1 |
| [41](41-backup-and-keys-decisions.md) | Backup and keys: decisions needed | todo | none | P2 |
| [42](42-ai-follow-ups.md) | AI follow-ups | in-progress | 26, 34 | P3 |
| [43](43-brain-dump-corrupts-facts.md) | Brain dump and AI links change the wrong data | done | none | P1 |
| [44](44-input-lost-quiz-reminders.md) | Input silently lost: dates, food quiz, reminders | done | none | P1 |
| [45](45-android-release-gaps.md) | Android release: no database backup, dead call and email buttons, Ollama | in-progress | none | P1 |
| [46](46-secrets-hardening.md) | Secrets: key overwrite, relock race, app switcher | done | none | P1 |
| [47](47-privacy-retention.md) | Privacy: deleted data stays, AI payloads kept, logs hold user data | in-progress | none | P2 |
| [48](48-accessibility.md) | Accessibility: unlabelled buttons, low contrast | in-progress | none | P2 |
| [49](49-ai-provider-reliability.md) | AI calls: stacked retries, no timeouts, wrong labels | todo | none | P2 |
| [50](50-small-audit-items.md) | Small audit items: wording, i18n, CI, dead code | in-progress | none | P3 |
