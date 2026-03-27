# Migration Guide

This document lists client-side actions needed when upgrading `com-tapp-sdk` to the next release after `0.1.6`.

## Action Required

### 1. Handle `fetchLinkData` and `fetchOriginLinkData` error responses from resolved promises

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

## Recommended Validation

### 1. Verify listener cleanup on Android

If your app adds/removes listeners for:
- `onDeferredLinkReceived`
- `onDidFailResolvingURL`

test mount/unmount and screen navigation flows once after upgrading. The Android listener detach crash path is fixed.

### 2. Re-run iOS Pods after upgrade

After bumping SDK version in your app:

```sh
cd ios
pod install
```

## No Action Needed

- Example app changes in this repository are not published to npm and do not affect client apps.
- Debug simulation helpers (`simulateDeferredLink`, `simulateFailResolving`) are for development/testing only.
- Podspec source-file handling for New Architecture vs Legacy is internal to the SDK package.
