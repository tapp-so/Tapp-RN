# Migration Guide

## Upgrading to the next release (unreleased)

The iOS `Tapp` pin moves from `1.1.24` to `1.1.26` and the `Tapp-Networking` pin from `1.1.7` to `1.1.8`. There are no JavaScript or TypeScript API changes.

`Tapp` `1.1.25` is not on CocoaPods trunk. Add these two lines at the top of your `ios/Podfile`:

```ruby
source 'https://github.com/tapp-so/Specs.git'   # must come first
source 'https://cdn.cocoapods.org/'
```

CocoaPods trunk is read-only since December 2026, so `Tapp` `1.1.25` and later are published only to [tapp-so/Specs](https://github.com/tapp-so/Specs). Both lines are required, in this order: once a Podfile declares any source, CocoaPods stops adding its default one.

Then update Pods:

```sh
cd ios
pod update Tapp Tapp-Networking
```

## Upgrading to 2.0.1

`com-tapp-so-sdk` `2.0.1` pins `Tapp` `1.1.24` and `Tapp-Networking` `1.1.7`. The minimum iOS version remains 15.0. There are no JavaScript or TypeScript API changes.

Update Pods after upgrading:

```sh
cd ios
pod update Tapp Tapp-Networking
```

`pod install` alone can fail against an existing `Podfile.lock` that still pins older `Tapp` / `Tapp-Networking` versions.

## Upgrading to 2.0.0

### Action Required

#### 1. Raise the iOS deployment target to 15.0+

`com-tapp-so-sdk` `2.0.0` depends on `Tapp` `1.1.23` and `Tapp-Networking` `1.1.7`, which require iOS 15.0.

- In `ios/Podfile`, set `platform :ios, '15.0'` (or higher). If your Podfile uses `platform :ios, min_ios_version_supported`, check which value your React Native version returns.
- In Xcode, set the app target's iOS Deployment Target (`IPHONEOS_DEPLOYMENT_TARGET`) to `15.0` or higher.

React Native 0.76 and newer default to iOS 15.1 and need no change. Apps on React Native 0.70-0.75 must raise it: 0.70-0.72 default to iOS 12.4, and 0.73-0.75 default to iOS 13.4.

Then re-run Pods:

```sh
cd ios
pod update Tapp Tapp-Networking
```

`pod install` alone can fail against an existing `Podfile.lock` that still pins the older `Tapp` / `Tapp-Networking` versions.

### No Action Needed

- No JavaScript or TypeScript API changes.
- No React Native bridge signature changes.

## Upgrading to 1.1.0

This document lists client-side actions needed when upgrading `com-tapp-so-sdk` to `1.1.0` (or newer) from `0.1.6` and earlier.

### Action Required

#### 1. Handle `fetchLinkData` and `fetchOriginLinkData` error responses from resolved promises

Runtime/SDK failures are now normalized to a resolved response with `error: true` (instead of always rejecting the promise).

- `fetchLinkData(deepLink)`:
  - Invalid input (`INVALID_URL`) can still reject.
  - Runtime failures can resolve with `{ error: true, message, ... }`.
- `fetchOriginLinkData()`:
  - Runtime failures can resolve with `{ error: true, message, ... }`.

#### Before

```ts
const result = await fetchLinkData(url);
// treated as success
useResult(result);
```

#### After

```ts
try {
  const result = await fetchLinkData(url);

  if (result.error) {
    // New runtime-failure path
    handleSdkError(result.message);
    return;
  }

  useResult(result);
} catch (error) {
  // Keep this for INVALID_URL or legacy/native rejection paths
  handleRejectedError(error);
}
```

Apply the same pattern to `fetchOriginLinkData()`.

### Recommended Validation

#### 1. Verify listener cleanup on Android

If your app adds/removes listeners for:
- `onDeferredLinkReceived`
- `onDidFailResolvingURL`

test mount/unmount and screen navigation flows once after upgrading. The Android listener detach crash path is fixed.

#### 2. Re-run iOS Pods after upgrade

After bumping SDK version in your app:

```sh
cd ios
pod install
```

### No Action Needed

- Example app changes in this repository are not published to npm and do not affect client apps.
- Debug simulation helpers (`simulateDeferredLink`, `simulateFailResolving`) are for development/testing only.
- `simulateTestEvent` is intentionally disabled; use the deferred/failure simulation helpers above when testing.
- Podspec source-file handling for New Architecture vs Legacy is internal to the SDK package.
