# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
