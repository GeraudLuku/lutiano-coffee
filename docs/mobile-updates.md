# Mobile app updates: automatic, soft and forced

Status: **Phase 1 (Android update gate, both apps) is implemented.** Shorebird is not set up yet, and iOS has no Firebase config (no `GoogleService-Info.plist`), so Remote Config only runs on Android.
Version names come from the latest `v*` Git tag; build numbers are the commit count (see below). Until a tag exists, the version name shows as `0.0.0`.

## Goals

- Ship Dart-level fixes and UI changes to users without waiting for store review (automatic).
- Ask users to update for important changes, without blocking them (soft).
- Block users on builds that cannot safely run, such as old builds that break against the API or a native change (forced).
- Turn a feature off in an emergency without a release (kill switch).

## Non-goals

- Changing native code (Kotlin, Swift, plugins with native code, permissions, `Info.plist`, Flutter engine version) without a store release.
  Shorebird cannot deliver these.
- Authorisation. Remote Config is a client-side gate and is readable from the app, so the API must still reject requests from clients it cannot serve.
- Store-free updates to the admin web app. It is a web app and is deployed like the API.

## The three components

| Component | Responsibility | Does not do |
|---|---|---|
| **Shorebird** (`shorebird_code_push`) | Delivers Dart code and Flutter assets as patches to one shipped release. | Native changes. Patches for other releases. |
| **Firebase Remote Config** | Holds the policy: minimum build, recommended build, kill switches, flags, rollout conditions. | Delivering code. Copy text. |
| **Store update APIs** | Binary updates. Play In-App Updates (immediate or flexible) on Android. A store link on iOS. | Anything on the Dart side. |

Remote Config decides **what the app should do**. Shorebird decides **which code it runs**. The store decides **which binary is installed**.

## Policy: Remote Config keys

One set of keys per app and platform, so the customer and seller apps can move at different speeds.

| Key | Type | Meaning |
|---|---|---|
| `{app}_{platform}_min_build` | integer | Builds below this are **forced** to update. The first build that contains a native change goes here. |
| `{app}_{platform}_recommended_build` | integer | Builds below this get a **soft** prompt. |
| `{app}_kill_switch` | boolean | Shows a maintenance screen with the store link. For emergencies only. |
| `{app}_flag_{name}` | boolean | Feature flags, read by the app. Used to disable a feature without a patch. |

- `app` is `customer` or `seller`, and `platform` is `android` or `ios`, so the keys are for example `customer_ios_min_build`.
- Compare the integer build number the app reports (`PackageInfo.buildNumber`). CI sets it to `git rev-list --count HEAD`, so it only goes up. `pubspec.yaml` is not edited for versions.
  The Android `versionCode` comes from it.
- To set `min_build` or `recommended_build` to the first fixed build, use the commit count of that build: `git rev-list --count <commit>`.
- CI reads the version name from the latest `v*` tag (`git describe --tags --match 'v*'`), so tag each store release (for example `v0.2.0`).
- Set the defaults in the app code. The app must work offline and on first launch, before any fetch.

## Decision table

| Situation | Mechanism | User sees |
|---|---|---|
| Dart bug fix or UI tweak for the installed release | Shorebird patch | Nothing. Applied on the next cold start. |
| New copy, flag or small behaviour change, same release | Remote Config flag | Nothing. |
| A feature that must be off now | Remote Config kill switch or flag | Feature hidden or maintenance screen. |
| Important update, not breaking | Raise `recommended_build` | Dismissible prompt. |
| Old builds cannot talk to the API, or a native change is required | Raise `min_build` | Blocking screen until the store update (or a ready patch and restart). |
| Native change or Flutter engine upgrade | New store release, then `min_build` | Store update (forced if `min_build` is raised). |

## Launch sequence

1. The app starts with the defaults in code, then activates the **cached** Remote Config values. The first frame uses these.
2. In the background, the app calls Remote Config `fetch` (with a minimum fetch interval) and then `activate` on the next launch or resume.
3. The `UpdateGate` widget at the root reads the policy:
   - Kill switch or below `min_build`: show the blocking screen.
   - Below `recommended_build`: show the soft prompt (at most once per day, dismissible).
   - Otherwise: continue.
4. In the background, the app checks Shorebird for a patch for its current release and downloads it. The patch applies on the **next** cold start.
5. A forced patch (a critical fix the team needs everyone on) shows "Restart to apply" in the blocking screen.

**Offline and failure policy:** if the fetch fails and there is no cached value, the gate **fails open** and lets the app run, because blocking users on network failure is worse than a delayed prompt. This is a decision to confirm (see below).

## Shorebird release workflow

1. Build and publish each store build with `shorebird release` (Android and iOS). This is what the patches attach to.
2. Ship a fix as a patch with `shorebird patch` to the **same** release version. Users on older releases do not get it.
3. Publish patches to a track. Start with `beta` or `staging`, test on a few devices, then promote to `stable`.
4. Roll out by percentage. Raise the percentage in steps and watch adoption and error metrics before going to 100%.
5. Roll back with the Shorebird console if a patch misbehaves. Then ship a corrective patch.

CI: the mobile pipeline (`ci(mobile)` PRs #47–#50) must install the Shorebird CLI, pin the Flutter version it needs, and run `release` for store builds and `patch` for fixes.

## Store and Remote Config rules

- **Apple.** Patches must not change the app's primary purpose. Shorebird says its approach complies (see the sources below), but a third-party source takes a stricter view. This is a risk to accept knowingly, not assume away. Check current App Store guideline 2.5.2 before the first production patch.
- **Remote Config fetch.** Do not call `fetchAndActivate` on every launch with a short cache. Firebase recommends separating fetch from activate and using a longer minimum fetch interval.
  The force check needs fresh values, so the design must choose the interval for it (see below).
- **Never put secrets in Remote Config.** Values are readable from the app.

## Security and privacy

- Remote Config values and Shorebird patches are read and run on the device. They are not authentication.
- Patches are signed by Shorebird. Confirm this in the setup and do not add unsigned code paths.
- Do not add user data to Remote Config conditions. Use the app version, platform, and a random rollout id only.
- The admin portal does not need to edit these values in the first phase. Edit them in the Firebase console, with access limited to the release team.

## Environments

- One Firebase project for `develop` and one for production, with the Remote Config keys in both.
- The develop apps point at the develop API, and Remote Config is tested there first.
- Shorebird release channels map to the same environments: test on `beta` in develop, then promote.

## Phases

1. **Foundation.** Add `firebase_core` and `firebase_remote_config` to the customer app. Add the `UpdateGate` widget with defaults and the Remote Config key reader. Tests for the gate logic (kill switch, min, recommended, offline).
2. **Shorebird on the customer app.** Set up Shorebird in CI. Release `1.0.0`. Ship a harmless patch to a beta track on Android and iOS. Verify the full path on a device.
3. **Prompts.** Soft prompt, blocking screen, Play In-App Updates on Android, store link on iOS. Copy in the existing `l10n` ARB files (English and French).
4. **Runbook.** How to raise `min_build` and `recommended_build`, publish and promote a patch, roll out by percentage, and roll back.
5. **Seller app.** Repeat phases 1–4 for the seller app.

## Open decisions

1. **Fail-open or fail-closed** when the fetch fails and there is no cached policy. This doc assumes fail-open.
2. **Force check interval.** How long a cached policy may be trusted before a forced block needs a fresh fetch. A longer interval saves fetches but delays forced blocks.
3. **Shorebird plan.** Confirm the plan covers rollouts, tracks and rollbacks, and the cost, before phase 2.
4. **Flutter version.** Percentage rollouts need recent Flutter releases in the builds. Check the version pinned in the apps before phase 2.
5. **Apple review risk.** Decide whether the team accepts the risk of patching iOS, or limits iOS to store releases.
6. **Start app.** Customer app first (this doc), or both apps in phase 1.

## Sources checked

- Shorebird tracks and percentage rollouts: [docs.shorebird.dev/code-push/tracks](https://docs.shorebird.dev/code-push/tracks/), [docs.shorebird.dev/code-push/guides/percentage-based-rollouts](https://docs.shorebird.dev/code-push/guides/percentage-based-rollouts/)
- Shorebird release notes (rollout ramps, Flutter version requirement): [RELEASE_NOTES.md v1.6.149](https://raw.githubusercontent.com/shorebirdtech/shorebird/v1.6.149/RELEASE_NOTES.md)
- Shorebird rollbacks: [shorebird.dev/blog/patch-rollback](https://shorebird.dev/blog/patch-rollback)
- Shorebird limitations (Dart-only patches, one release version): [docs.shorebird.dev/code-push/faq](https://docs.shorebird.dev/code-push/faq/)
- App Store policy for OTA updates (third-party view, not authoritative): [bitrise.io policy explainer](https://bitrise.io/blog/post/what-app-stores-allow-with-ota-updates-apple-and-google-policy-explained)
- Firebase Remote Config on Flutter: [firebase.google.com/docs/remote-config/flutter/get-started](https://firebase.google.com/docs/remote-config/flutter/get-started)
- Firebase Remote Config fetch efficiency: [firebase.google.com/docs/remote-config/optimization-best-practices](https://firebase.google.com/docs/remote-config/optimization-best-practices)
