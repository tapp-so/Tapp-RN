import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import type { TappLinkDataResponse } from './Types';

const { TappEventEmitter } = NativeModules;
import ComTappSoSdkTurbo from './NativeComTappSoSdk';

const eventEmitterModule =
  Platform.OS === 'ios'
    ? TappEventEmitter
    : Platform.OS === 'android'
      ? ComTappSoSdkTurbo
      : undefined;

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
