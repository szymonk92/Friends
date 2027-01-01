# HANDOFF

## Goal
Improve Inner Circle (repo/dir still `Friends`/`friends-mobile`, bundle `com.friendz.app`): fix audited bugs, make the who-knows-whom graph useful, make the UI consistent (fz design system).

## State (2027-01-01)
- First release: **free users, no AI**. `friends-mobile/lib/constants/features.ts` `AI_ENABLED = false` hides every AI entry point; flip it to bring them back.
- Audit of 2026-12-24 fixed, PR #19 merged to `main` (2027-01-02): 43, 44, 46 done; 45, 47, 48, 50 partly. Dev tools are development builds only; deleting a person now really removes their data.
- New native module `expo-screen-capture` and `blockedPermissions`: needs a fresh native build. Local `android/`, `ios/` are gitignored and not synced with `app.json` (`expo prebuild`).
- Not checked on a phone (none connected): 40, 45, secrets screenshot block, darker text colours.

## Next
- Phone test (40 + the above): install the release APK with `apksigner` debug signing + `adb install -r` (see Gotchas), never uninstall. Then 48 (large fonts), 50 (small items), 39 (languages), 41 (decisions).
- Before AI returns: 49, the AI half of 47, 42.
- async-storage 3 waits for Expo 59; R8 only with a full release test; iOS profile expires every 7 days (rebuild).

## SDK 58 notes
- Clean install needed (`rm -rf node_modules package-lock.json && npm install`); `expo-symbols ~58` added explicitly (expo-router peer). Removed unused `@testing-library/*` (no tests use them; expo-router 58 wants RNTL 14 + test-renderer).
- Native: ported from a fresh `expo prebuild` in a temp dir: Gradle 9.4.1, `android.builtInKotlin=false`/`newDsl=false`, `proguard-android-optimize.txt`, `sentry.gradle.kts`. R8 (`enableMinifyInReleaseBuilds`) deliberately NOT enabled.
- Skia 2.14: `Skia.Path.Circle()` instead of `Make().addCircle`. RN 0.88: `ViewToken` not exported; FlatList header/empty must be `undefined`, not `null`.
- Still on old majors, separate task: async-storage 3, @anthropic-ai/sdk 1.x, drizzle 0.45.
- Docs refreshed: `friends-mobile/CLAUDE.md` stack (SDK 58, Argon2/session secrets), `docs/BUILD_APK.md` local build steps, issues index.
- `ios/` is gitignored, local only; app name is Inner Circle (workspace `InnerCircle`).

## Key paths
- Graph: `app/network.tsx`, `components/graph/*`, `lib/graph/{layout,suggestions}.ts`
- Tokens: `lib/design/tokens.ts`; Paper theme `lib/theme.ts`; `components/{PrimaryButton,AppBar,Pill}.tsx`
- Secrets: `lib/crypto/aead.ts`, `lib/crypto/biometric-secrets.ts`

## Gotchas
- Android build (check exit code!): `export $(grep '^SENTRY_AUTH_TOKEN=' .env.local)` then `./gradlew assembleRelease` from `android/`. **Check the exit code, not a piped `tail`** (a piped failure once installed a stale APK).
- Semgrep malware-firewall proxy (`~/.gradle/gradle.properties`, mfw block) → JDK 17 gives SSL PKIX errors on Maven. Fix per build: copy JDK17 `cacerts`, `keytool -importcert` `~/.semgrep/mfw/ca.pem`, then `JAVA_TOOL_OPTIONS="-Djavax.net.ssl.trustStore=<copy> -Djavax.net.ssl.trustStorePassword=changeit"`.
- Phone copy is debug-signed: `apksigner sign --ks android/app/debug.keystore` (pass `android`, alias `androiddebugkey`) then `adb install -r`. Never uninstall.
- Graph: page ScrollView is locked while touching the graph (`onTouchingChange`); pinch zooms around the selected person if any.
- QueryClient staleTime 5 min → wrong invalidation keys = stale UI. Soft deletes only.
- Jest runs in Europe/Warsaw; d3-* mapped to UMD. Release builds silence console.log.
- Never read screenshots; user verifies visuals on device.
