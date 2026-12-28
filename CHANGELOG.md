# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.2] - 2026-12-28

### Changed

- iOS: Bumped the `Tapp` pin to `1.1.26` and the `Tapp-Networking` pin to `1.1.8`. These native versions give SDK errors readable descriptions, for example when Tapp rejects the credentials (HTTP 401).
- iOS: `Tapp` `1.1.25` and later are published only to the `tapp-so/Specs` CocoaPods repo. Apps must add `source 'https://github.com/tapp-so/Specs.git'` followed by `source 'https://cdn.cocoapods.org/'` to their Podfile. See MIGRATION.md.

### Fixed

- iOS: `Tapp.shouldProcess` and `fetchLinkData` apply the same check under an MMP affiliate.
- iOS: Deferred link data is stored even when no delegate is set, so `fetchOriginLinkData` can return it.

## [2.0.1] - 2026-11-12

### Changed

- iOS: Bumped the `Tapp` pin to `1.1.24`; `Tapp-Networking` remains pinned to `1.1.7`.

### Fixed

- Example-only iOS: The Podfile now raises pod deployment targets to iOS 15 and works around the fmt 11.0.2 consteval failure on Xcode 26.4+/27.
- iOS: `Tapp` `1.1.24` includes the stale-keychain affiliate configuration fix from Tapp-iOS.
- iOS: Fixed the podspec `s.source` URL to use the real GitHub repository, `https://github.com/tapp-so/Tapp-RN.git`.

## [2.0.0] - 2026-11-03

### Changed

- **BREAKING** iOS: Minimum iOS is now 15.0, required by `Tapp` `1.1.23` / `Tapp-Networking` `1.1.7`. Apps targeting iOS 13 or 14 must raise their deployment target.
- iOS: Pinned native SDK dependencies:
  - `Tapp` `1.1.23`
  - `Tapp-Networking` `1.1.7`
- iOS: The Tapp affiliate device-match request now uses the updated `/v1/ref/touch` endpoint. That behavior lives inside `Tapp` `1.1.23`. The request contents are unchanged.
- Android: Bumped `Tapp-Native` to `1.1.6`.

### Fixed

- Android: A repeat install whose impression was already counted (within about 90 days) receives the deferred link (`onDeferredLinkReceived`) instead of a resolve failure (`onDidFailResolvingURL`).
- Android: Tapp-Core now declares `android.permission.INTERNET`, which is merged into consuming apps. The React Native app template already declares it in the main manifest, so this only affects apps that removed it.
- Android: The device-match request is retried at most once, and only after a network error, a timeout, HTTP 429, or HTTP 5xx. Other errors are not retried.
- Android: The install is reported as not attributed (no JS event is emitted) instead of re-sending the device-match request on every cold start when the Play Install Referrer carries no Tapp match ID, when the backend answers 404 "Data miss-match", or when it answers 422 for a missing match ID after the real referrer was sent.

### Notes

- No JavaScript or TypeScript public API changes.
- No React Native bridge signature changes.

## [1.1.1] - 2026-07-06

### Fixed

- Android: Bumped `Tapp-Native` to `1.1.5` for safer backend error-envelope handling and sensitive-log redaction.
- iOS: Redacted production-sensitive native bridge logs.
- Example: Removed credential-shaped sample values from the example app.

### Changed

- iOS: Pinned native SDK dependencies to tested versions:
  - `Tapp` `1.1.22`
  - `Tapp-Networking` `1.1.6`

### Notes

- No JavaScript or TypeScript public API changes.
- No React Native bridge signature changes.

## [1.1.0] - 2026-03-27

### Fixed
- **Android**: Hardened deferred/failure deep-link event listener lifecycle for add/remove, buffering, host resume, and detach cleanup reliability.
- **iOS**: Excluded generated iOS sources from podspec source discovery to avoid New Architecture consumer integration issues.

### Changed
- **API**: `fetchLinkData` and `fetchOriginLinkData` now normalize runtime/native failures into resolved payloads with `error: true`; invalid `fetchLinkData` URL input (`INVALID_URL`) still rejects.
- **API**: `simulateTestEvent` remains available for backward compatibility but is intentionally disabled; use `simulateDeferredLink` and `simulateFailResolving` for testing.

### Added
- **Tests**: Added regression coverage for Android event delivery/queue reliability and API guard coverage for disabled simulation behavior.
- **Docs**: Updated README structure and added migration guidance for the attribution/fetch contract behavior.

## [0.1.6] - 2026-01-29

### Fixed
- **Android**: Bumped `Tapp-Native` dependency to `1.1.4`.

## [0.1.5] - 2026-01-29

### Fixed
- **Android**: Fixed consumer app build failures with New Architecture by setting `includesGeneratedCode: false`.
- **iOS**: Fixed consumer app build failures with New Architecture:
  - Changed codegen header import from workspace-relative path to canonical `<ComTappSoSdkSpec/ComTappSoSdkSpec.h>` format.
  - Added `__has_include` guards for robust header resolution across different RN/Pods layouts.
  - Added `!ios/generated` exclusion to prevent shipping bob-generated codegen files.

## [0.1.3] - 2026-01-28

### Fixed
- **iOS**: Added explicit `Tapp-Networking` dependency to podspec to support `use_frameworks! :linkage => :static` without manual Podfile modifications in consumer apps.

## [0.1.2] - 2026-01-27

### Fixed
- **Android**: Cold-start event buffering with flush retry scheduler (100ms interval, 2s max).
- **Android**: `isReactActive()` helper with fallback for New Architecture.
- **Android**: Re-enqueue events on emit failure for guaranteed delivery.
- **iOS**: Fixed `EXC_BAD_ACCESS` crash by removing `self.bridge`/`moduleForClass` usage.
- **iOS**: Fixed TurboModule type mismatch using `UnsafeObject` for simulation methods.
- **iOS**: Thread safety with main queue dispatch for all event emitter access.

### Added
- **iOS**: DEBUG-only `simulateDeferredLink` and `simulateFailResolving` methods for testing.
- **iOS**: URL schemes (`tapp://`, `comtappsosdk://`) in example app.

### Changed
- Removed verbose debug logs from production code (Android/JS).

## [0.1.1] - 2026-01-27

### Fixed
- **Android**: Events now correctly flush from buffer to JS listeners in New Architecture (TurboModules) by exposing `addListener`/`removeListeners`.
- **Android**: Fixed `listenerCount` logic to allow buffered events to reach listeners attached after emission.
- **iOS**: Implemented reliable event buffering to prevent dropped events during cold start.
- **iOS**: Added `simulateTestEvent` stub (returns unsupported) to match Android behavior for uniform API surface.
- **Example App**: Guarded `simulateTestEvent` call on iOS to prevent confusion.

## [0.1.0] - 2026-01-26

### Added
- Initial public release of the Tapp React Native SDK
- Event tracking with 40+ predefined event types and custom events
- Deep linking and deferred deep link attribution
- Affiliate URL generation
- TurboModules support for React Native New Architecture
- iOS 13.0+ and Android API 21+ support
