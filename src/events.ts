import { NativeEventEmitter, NativeModules } from 'react-native';
import type { TappLinkDataResponse } from './Types';

const { EventEmitter } = NativeModules;
const eventEmitter = new NativeEventEmitter(EventEmitter);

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
