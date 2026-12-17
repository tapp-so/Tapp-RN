# com-tapp-so-sdk

`com-tapp-so-sdk` provides the official React Native integration for Tapp, giving iOS and Android apps a single JS/TS API for SDK initialization, deep-link attribution, tracked URL generation, and event reporting.

Use this package to decide whether incoming links should be processed by Tapp, retrieve resolved link payloads, and subscribe to deferred-link callbacks from the native SDKs.

## Prerequisites

- React Native `>=0.70.0`
- Tapp credentials for your app:
  - `authToken`
  - `tappToken`
- Android app with `minSdk 24` and `compileSdk 34+`
- iOS app with deployment target `15.0+`

## Installation

### 1) Add dependency

```bash
yarn add com-tapp-so-sdk
# or
npm install com-tapp-so-sdk
```

### 2) Android setup (required)

This SDK depends on Tapp Android artifacts published through JitPack.

Add JitPack to your Android repositories:

```gradle
// android/settings.gradle (or project-level repositories)
dependencyResolutionManagement {
  repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
  repositories {
    google()
    mavenCentral()
    maven { url 'https://jitpack.io' }
  }
}
```

Ensure your Android app build config is compatible:

```gradle
// android/app/build.gradle
android {
  compileSdkVersion 34

  defaultConfig {
    minSdkVersion 24
  }

  compileOptions {
    sourceCompatibility JavaVersion.VERSION_1_8
    targetCompatibility JavaVersion.VERSION_1_8
  }

  kotlinOptions {
    jvmTarget = '1.8'
  }
}
```

### 3) iOS setup

Set iOS deployment target to `15.0+`:

```ruby
# ios/Podfile
platform :ios, '15.0'
```

Add the Tapp specs source at the top of the Podfile, before the CocoaPods CDN:

```ruby
# ios/Podfile
source 'https://github.com/tapp-so/Specs.git'   # must come first
source 'https://cdn.cocoapods.org/'
```

CocoaPods trunk is read-only since December 2026, so `Tapp` `1.1.25` and later are published only to [tapp-so/Specs](https://github.com/tapp-so/Specs). Both lines are required, in this order: once a Podfile declares any source, CocoaPods stops adding its default one.

Install and refresh pods:

```bash
cd ios
pod repo update
pod install
```

## Deep Link Setup

To enable incoming link handling, complete both setup tracks:

1. Configure your app in the Tapp dashboard.
2. Enable Universal Links / App Links in your native project.

**Note:** After your application is configured in the Tapp dashboard, Tapp manages the association files required for verification: `apple-app-site-association` (iOS) and `assetlinks.json` (Android). You do not host these files yourself.

### 1. Configure your application in the Tapp dashboard

General fields:

- Application Name
- Android App Identifier
- iOS Bundle Identifier
- Apple App Store ID

When Android deep linking is enabled:

- Enable Android Deep Linking
- SHA-256 Certificate Fingerprint
- Android App Scheme

When iOS universal linking is enabled:

- Enable iOS Universal Linking
- App ID Prefix
- iOS App Scheme

These values must match your real app configuration:

- **Android App Identifier** -> Android application ID (for example `com.example.app`)
- **SHA-256 Certificate Fingerprint** -> signing certificate fingerprint used for the distributed build
- **Android App Scheme** -> custom scheme configured in your Android manifest (if used)
- **iOS Bundle Identifier** -> bundle identifier configured in Xcode
- **Apple App Store ID** -> published App Store app ID, when applicable
- **App ID Prefix** -> Apple Team ID / App ID prefix used with Associated Domains
- **iOS App Scheme** -> URL Types scheme configured in Xcode (if used)

### 2. Enable iOS Universal Links

In Xcode, open your app target and enable **Associated Domains**.

Add your Tapp-managed link domain:

```text
applinks:your-tapp-link-domain.com
```

Ensure your iOS Bundle Identifier and App ID Prefix match dashboard values.

If custom URL schemes are part of your flow, ensure iOS App Scheme matches URL Types.

For reliable Universal Link validation, test on a physical device.

After dashboard setup, Tapp serves the required `apple-app-site-association` file for your configured link domain.

### 3. Enable Android App Links

Add an intent filter to the receiving activity (usually the launcher activity) in `android/app/src/main/AndroidManifest.xml`:

```xml
<intent-filter android:autoVerify="true">
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />

    <data
        android:scheme="https"
        android:host="your-tapp-link-domain.com" />
</intent-filter>
```

If needed, restrict matching using attributes such as `android:pathPrefix`.

Ensure these values align with dashboard configuration:

- Android App Identifier matches your Android application ID
- SHA-256 Certificate Fingerprint matches the certificate used to sign your app
- Android App Scheme matches manifest URL-scheme configuration (if used)

After dashboard setup, Tapp serves `assetlinks.json` for your configured link domain.

### 4. Use the SDK link APIs

Use `shouldProcess` before resolving incoming links, then fetch link data when applicable:

```tsx
import { fetchLinkData, fetchOriginLinkData, shouldProcess } from 'com-tapp-so-sdk';

async function handleIncomingLink(incomingUrl: string) {
  if (await shouldProcess(incomingUrl)) {
    const data = await fetchLinkData(incomingUrl);
    console.log('Resolved link data:', data);
  }

  const originData = await fetchOriginLinkData();
  console.log('Origin link data:', originData);
}
```

### Integration Checklist

- [ ] Add package dependency
- [ ] Add JitPack to Android repositories
- [ ] Confirm Android `minSdk 24` and `compileSdk 34+`
- [ ] Confirm iOS deployment target `15.0+`
- [ ] Configure dashboard application identifiers and link fields
- [ ] Enable iOS Associated Domains and Android App Links
- [ ] Initialize SDK once during app startup
- [ ] Run smoke checks from **Verify Integration**

## Minimal Integration

Use this as a minimum working startup flow.

```tsx
import { useEffect } from 'react';
import { start } from 'com-tapp-so-sdk';

export default function App() {
  useEffect(() => {
    start({
      authToken: 'YOUR_AUTH_TOKEN',
      env: 'SANDBOX',
      tappToken: 'YOUR_TAPP_TOKEN',
    });
  }, []);

  return null;
}
```

## Verify Integration

After `start(...)`, run a short smoke test:

```tsx
import { fetchOriginLinkData, shouldProcess } from 'com-tapp-so-sdk';

async function verifyTappSdk() {
  const shouldHandle = await shouldProcess('https://example.com');
  const origin = await fetchOriginLinkData();

  console.log('shouldProcess(example):', shouldHandle);
  console.log('origin link data:', origin);
}
```

Expected results:

- `shouldProcess(...)` returns `true` or `false` without throwing
- `fetchOriginLinkData()` resolves without throwing

## Recommended App Bootstrap Pattern

Use this pattern for production-friendly startup: initialize once, attach listeners once, optionally process a cold-start link, and expose loading/ready/error state.

```tsx
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDeferredLinkListener,
  addDidFailResolvingURLListener,
  fetchLinkData,
  shouldProcess,
  start,
} from 'com-tapp-so-sdk';

type BootstrapState = 'idle' | 'loading' | 'ready' | 'error';

export function useTappBootstrap(initialLink?: string) {
  const [state, setState] = useState<BootstrapState>('idle');
  const [lastError, setLastError] = useState<unknown>(null);
  const startedRef = useRef(false);

  const initialize = useCallback(async () => {
    if (startedRef.current) {
      setState('ready');
      return;
    }

    setState('loading');
    try {
      start({
        authToken: 'YOUR_AUTH_TOKEN',
        env: 'PRODUCTION',
        tappToken: 'YOUR_TAPP_TOKEN',
      });

      const deferredSub = addDeferredLinkListener((event) => {
        console.log('Deferred link:', event);
      });

      const failSub = addDidFailResolvingURLListener((event) => {
        console.log('Deferred-link resolve failed:', event);
      });

      if (initialLink && (await shouldProcess(initialLink))) {
        const data = await fetchLinkData(initialLink);
        console.log('Cold-start link data:', data);
      }

      startedRef.current = true;
      setState('ready');

      return () => {
        deferredSub.remove();
        failSub.remove();
      };
    } catch (err) {
      setLastError(err);
      setState('error');
      throw err;
    }
  }, [initialLink]);

  useEffect(() => {
    let cleanup: (() => void) | void;
    initialize().then((c) => {
      cleanup = c;
    });

    return () => {
      if (cleanup) cleanup();
    };
  }, [initialize]);

  return useMemo(() => ({ state, lastError }), [state, lastError]);
}
```

### Where to use this pattern

Use this bootstrap hook in your app root (the first mounted screen/component after app startup), so Tapp initialization and listener attachment happen immediately.

```tsx
import { Text, View } from 'react-native';
import { useTappBootstrap } from './useTappBootstrap';

export default function App() {
  const { state, lastError } = useTappBootstrap();

  if (state === 'loading' || state === 'idle') {
    return <Text>Initializing...</Text>;
  }

  if (state === 'error') {
    return <Text>{String(lastError)}</Text>;
  }

  return (
    <View>
      <Text>App Ready</Text>
    </View>
  );
}
```

## Public API Summary

- `start(config)` initializes the SDK
- `url(influencer, adGroup?, creative?, data?)` generates a tracking URL
- `handleTappEvent(event)` reports predefined or custom events
- `shouldProcess(deepLink)` checks if a link should be handled by Tapp
- `fetchLinkData(deepLink)` resolves attribution payload for an incoming link
- `fetchOriginLinkData()` returns deferred/origin attribution payload
- `addDeferredLinkListener(listener)` subscribes to deferred deep link events
- `addDidFailResolvingURLListener(listener)` subscribes to resolve-failure events

## Debug Simulation Notes

- `simulateTestEvent()` is intentionally disabled and kept only for backward compatibility.
- `simulateDeferredLink(...)` and `simulateFailResolving(...)` are debug helpers and should never be used in production logic.

## Troubleshooting

### iOS build fails

- Confirm deployment target is `15.0+`
- Reinstall pods:

```bash
cd ios
rm -rf Pods Podfile.lock
pod install
```

### Android cannot resolve Tapp dependencies

- Confirm `maven { url 'https://jitpack.io' }` exists in app-level dependency repositories
- Sync Gradle and rebuild

### Events or attribution data do not appear

- Ensure `start(...)` runs once during app startup
- Verify dashboard credentials (`authToken`, `tappToken`, env)
- Verify deep link domain and app identifiers are consistent between dashboard and app

## License

See [LICENSE](./LICENSE) for full licensing and usage terms.
