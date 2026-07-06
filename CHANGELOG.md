# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
