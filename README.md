# Tapp React Native SDK

The official React Native SDK for [Tapp](https://www.tapp.so/) — the growth and attribution platform for modern apps.

![npm version](https://img.shields.io/npm/v/com-tapp-so-sdk)
![license](https://img.shields.io/npm/l/com-tapp-so-sdk)
![platform](https://img.shields.io/badge/platform-ios%20%7C%20android-lightgrey)

## Overview

The Tapp React Native SDK allows you to integrate Tapp's powerful attribution and event tracking into your iOS and Android applications. With this SDK, you can:

- **Track Events**: Monitor user actions like purchases, registrations, and custom interactions.
- **Deep Linking**: Handle deferred deep links to attribute installs and route users to specific content.
- **Affiliate Integration**: Generate dynamic tracking URLs for influencers and partners.
- **Cross-Platform Support**: Seamlessly unified API for both iOS and Android.

## Features

- 🚀 **Easy Initialization**: Single configuration step for both platforms.
- 📊 **Event Tracking**: 40+ predefined event types plus support for custom events.
- 🔗 **Deep Linking**: robust support for direct and deferred deep linking.
- 🌐 **Affiliate URL Generation**: Create tracking links programmatically.
- ⚡ **TurboModules Support**: Ready for React Native's New Architecture.

## Requirements

- **React Native**: >= 0.70.0
- **iOS**: 13.0+
- **Android**: 5.0+ (API Level 21+)
- **TypeScript**: 5.0+ (recommended)

## Installation

1. Install the package using `yarn` or `npm`:

```sh
yarn add com-tapp-so-sdk
# or
npm install com-tapp-so-sdk
```

2. **iOS Only**: Install CocoaPods dependencies.

```sh
cd ios && pod install
```

3. **Android**: No extra steps required (auto-linked).

## Configuration

To start using the SDK, you need to initialize it with your unique **App Token** and **Auth Token** from the [Tapp Dashboard](https://dashboard.tapp.so).

It is recommended to initialize the SDK early in your app's lifecycle, such as in your root App component `useEffect`.

```tsx
import React, { useEffect } from 'react';
import { start } from 'com-tapp-so-sdk';

const App = () => {
  useEffect(() => {
    start({
      authToken: 'YOUR_AUTH_TOKEN',
      tappToken: 'YOUR_TAPP_TOKEN',
      env: 'SANDBOX', // or 'PRODUCTION'
    });
  }, []);

  return <YourAppContent />;
};
```

> **Note**: Use `env: 'SANDBOX'` for development/testing and change to `'PRODUCTION'` for App Store/Play Store builds.

## Usage

### 1. Tracking Events

Track standard or custom events to measure user engagement and campaign performance.

**Standard Event:**

```tsx
import { handleTappEvent, EventAction } from 'com-tapp-so-sdk';

// Track a "Purchase" event
await handleTappEvent({
  eventAction: EventAction.TAPP_PURCHASE,
  metadata: {
    price: 29.99,
    currency: 'USD',
    product_id: 'prod_123',
    success: true,
  },
});
```

**Custom Event:**

```tsx
// Track a custom event with a specific name
await handleTappEvent({
  eventAction: EventAction.CUSTOM,
  customValue: 'my_custom_action',
  metadata: {
    level_achieved: 5,
    score: 1200,
  },
});
```

### 2. Deep Linking & Attribution

Retrieve attribution data when your app is opened via a Tapp link.

**Fetch Deferred Link Data (First Launch):**

```tsx
import { fetchOriginLinkData } from 'com-tapp-so-sdk';

const checkAttribution = async () => {
  const result = await fetchOriginLinkData();
  
  if (!result.error) {
    console.log('Attribution Data:', result.data);
    console.log('Campaign:', result.data?.campaign);
    console.log('Is First Session:', result.isFirstSession);
  } else {
    console.log('Attribution Error/Empty:', result.message);
  }
};
```

**Handling Deep Links (Runtime):**

```tsx
import { Linking } from 'react-native';
import { fetchLinkData, shouldProcess } from 'com-tapp-so-sdk';

// In your deep link handler
const handleUrl = async (url: string) => {
  if (shouldProcess(url)) {
    const linkData = await fetchLinkData(url);
    console.log('Tapp Deep Link Data:', linkData);
  } else {
    // Handle standard deep link
  }
};

// Listen for incoming links
Linking.addEventListener('url', ({ url }) => handleUrl(url));
```

### 3. Generate Affiliate URLs

Create shareable tracking links for your users (e.g., "Invite a Friend").

```tsx
import { url } from 'com-tapp-so-sdk';

const generateInviteLink = async () => {
  try {
    const inviteLink = await url(
      'user_123',           // Influencer/User ID
      'summer_promo',       // Ad Group (optional)
      'banner_v1',          // Creative (optional)
      { source: 'app_share' } // Custom Data (optional)
    );
    console.log('Share this link:', inviteLink);
  } catch (error) {
    console.error('Failed to generate link:', error);
  }
};
```

## API Reference

### `start(config: InitConfig): void`

Initializes the SDK.

- `authToken`: Your API authentication token.
- `tappToken`: Your unique App token.
- `env`: `'PRODUCTION'` | `'SANDBOX'`.

### `handleTappEvent(event: TappEventType): Promise<string>`

Tracks a user event.

- `eventAction`: One of `EventAction` enums (e.g., `TAPP_LOGIN`, `TAPP_PURCHASE`).
- `customValue`: String identifier for `EventAction.CUSTOM`.
- `metadata`: Object `{ [key: string]: string | number | boolean }`.

### `fetchOriginLinkData(): Promise<TappLinkDataResponse>`

Fetches attribution data for the current installation/session (deferred deep linking).

**Response (`TappLinkDataResponse`):**
- `error`: `boolean`
- `data`: `{ [key: string]: string }` (campaign params, etc.)
- `tappUrl`: `string`
- `isFirstSession`: `boolean`

### `url(influencer: string, adGroup?: string, creative?: string, data?: object): Promise<string>`

Generates a tracking URL for the specified parameters.

## Architecture Notes

### React Native New Architecture (Fabric/TurboModules)

This SDK is fully compatible with React Native's New Architecture.
- **Android**: Supports TurboModules via C++ bindings.
- **iOS**: Fully implemented in Objective-C++ / Swift with TurboModule support enabled.

No additional configuration is required; the SDK automatically detects the architecture enabled in your project.

## Troubleshooting

**iOS: Build Failures ("Swift compiler error" or "module not found")**
- Ensure your iOS deployment target is 13.0 or higher.
- Try cleaning pods: `cd ios && rm -rf Pods Podfile.lock && pod install`.
- Ensure you open the `.xcworkspace` file, not the `.xcodeproj`.

**Android: "SDK not initialized"**
- Ensure `start()` is called immediately upon app launch.
- Check that your `tappToken` matches the package name defined in the Tapp Dashboard.

**Events not showing in Dashboard**
- Check if `env` is set to `'SANDBOX'` while looking at live data (or vice versa).
- Verify internet connectivity on the device/simulator.

## Contributing

We welcome contributions! Please follow this workflow:

1.  **Fork & Clone**: Clone the repository to your local machine.
2.  **Create a Branch**: Always create a new branch for your changes (`git checkout -b fix/issue-description`).
3.  **Install Dependencies**: Run `yarn` in the root directory.
4.  **Run Example App**: Use `yarn example ios` or `yarn example android` to test your changes.
5.  **Commit & Push**: Commit your changes and push to your fork.
6.  **Open a PR**: Submit a Pull Request to the `main` branch.

## License

MIT License. See [LICENSE](LICENSE) for details.
