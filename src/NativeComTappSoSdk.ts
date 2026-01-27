import { TurboModuleRegistry, type TurboModule } from 'react-native';
import { type UnsafeObject } from 'react-native/Libraries/Types/CodegenTypes';

export interface Spec extends TurboModule {
  start(authToken: string, env: string, tappToken: string): void;

  url(
    influencer: string,
    adGroup?: string,
    creative?: string,
    data?: { [key: string]: string }
  ): Promise<string>;

  handleTappEvent(
    eventAction: number,
    customValue?: string,
    metadata?: UnsafeObject
  ): Promise<string>;

  fetchLinkData(deepLink: string): Promise<{
    error: boolean;
    message?: string;
    tappUrl?: string;
    attrTappUrl?: string;
    influencer?: string;
    data?: { [key: string]: string };
    isFirstSession?: boolean;
    deepLink?: string;
  }>;

  shouldProcess(deepLink: string): Promise<boolean>;

  fetchOriginLinkData(): Promise<{
    error: boolean;
    message?: string;
    tappUrl?: string;
    attrTappUrl?: string;
    influencer?: string;
    data?: { [key: string]: string };
    isFirstSession?: boolean;
  }>;

  simulateTestEvent(): void;

  // DEBUG-only: iOS simulation methods for testing event delivery
  // Using UnsafeObject to match NSDictionary* in Obj-C TurboModule
  simulateDeferredLink(payload: UnsafeObject): void;
  simulateFailResolving(url: string, errorMessage: string): void;

  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

export default TurboModuleRegistry.getEnforcing<Spec>('ComTappSoSdk');
