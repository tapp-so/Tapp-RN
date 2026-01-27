import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import type { TappLinkDataResponse } from './Types';

const { TappEventEmitter, ComTappSoSdk } = NativeModules;
import ComTappSoSdkTurbo from './NativeComTappSoSdk';

let eventEmitterModule: any;

if (Platform.OS === 'ios') {
  eventEmitterModule = TappEventEmitter;
} else if (Platform.OS === 'android') {
  // Policy: Prefer NativeModules.ComTappSoSdk because it is consistently wired
  if (ComTappSoSdk && typeof ComTappSoSdk.addListener === 'function') {
    eventEmitterModule = ComTappSoSdk;
  } else if (
    ComTappSoSdkTurbo &&
    typeof ComTappSoSdkTurbo.addListener === 'function'
  ) {
    eventEmitterModule = ComTappSoSdkTurbo;
  }
}

if (!eventEmitterModule) {
  console.warn(
    `[TappSDK] Event emitter module is undefined for platform: ${Platform.OS}. Events will not be received.`
  );
}

const eventEmitter = new NativeEventEmitter(eventEmitterModule);

export function addDeferredLinkListener(
  listener: (response: TappLinkDataResponse) => void
) {
  return eventEmitter.addListener('onDeferredLinkReceived', listener);
}

export function addDidFailResolvingURLListener(
  listener: (response: { url: string; error: string }) => void
) {
  return eventEmitter.addListener('onDidFailResolvingURL', listener);
}

export function addTestListener(listener: (data: { test: string }) => void) {
  return eventEmitter.addListener('onTestListener', listener);
}
