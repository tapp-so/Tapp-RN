import type { TappLinkDataResponse } from '../Types';
import {
  fetchLinkData,
  fetchOriginLinkData,
  simulateTestEvent,
} from '../index';

jest.mock('react-native', () => {
  const mockComTappSoSdk = {
    start: jest.fn((_auth: string, _env: string, _tappToken: string) => {}),
    url: jest.fn(
      (
        _influencer: string,
        _adGroup?: string,
        _creative?: string,
        _data?: { [key: string]: string }
      ) => Promise.resolve('https://example.com')
    ),
    handleTappEvent: jest.fn(
      (_event: number, _custom?: string, _meta?: object) =>
        Promise.resolve('ok')
    ),
    fetchLinkData: jest.fn((_deepLink: string) =>
      Promise.resolve({ error: false, data: {} } as TappLinkDataResponse)
    ),
    shouldProcess: jest.fn((_deepLink: string) => Promise.resolve(true)),
    fetchOriginLinkData: jest.fn(() =>
      Promise.resolve({ error: false, data: {} } as TappLinkDataResponse)
    ),
    simulateTestEvent: jest.fn(() => {}),
    simulateDeferredLink: jest.fn((_payload: object) => {}),
    simulateFailResolving: jest.fn((_url: string, _error: string) => {}),
    addListener: jest.fn((_eventName: string) => {}),
    removeListeners: jest.fn((_count: number) => {}),
  };

  class NativeEventEmitter {
    addListener(_eventName: string, _listener: (...args: unknown[]) => void) {
      return { remove: jest.fn() };
    }
  }

  return {
    Platform: { OS: 'android' },
    TurboModuleRegistry: {
      getEnforcing: jest.fn((_moduleName: string) => mockComTappSoSdk),
    },
    NativeModules: {
      ComTappSoSdk: mockComTappSoSdk,
      TappEventEmitter: {
        addListener: jest.fn(),
        removeListeners: jest.fn(),
      },
    },
    NativeEventEmitter,
  };
});

const getMockNativeModule = () =>
  require('../NativeComTappSoSdk').default as {
    fetchLinkData: jest.Mock;
    fetchOriginLinkData: jest.Mock;
    simulateTestEvent: jest.Mock;
  };

describe('attribution contract guard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('keeps successful fetchLinkData responses unchanged', async () => {
    const nativeResponse: TappLinkDataResponse = {
      error: false,
      message: undefined,
      tappUrl: 'tapp://campaign',
      attrTappUrl: 'tapp://attr',
      influencer: 'alice',
      data: { campaign: 'spring' },
      isFirstSession: true,
      deepLink: 'https://nta.tapp.so?t=123',
    };
    getMockNativeModule().fetchLinkData.mockResolvedValueOnce(nativeResponse);

    await expect(fetchLinkData('https://nta.tapp.so?t=123')).resolves.toEqual(
      nativeResponse
    );
  });

  it('normalizes runtime fetchLinkData rejection into an error response', async () => {
    getMockNativeModule().fetchLinkData.mockRejectedValueOnce({
      code: 'FETCH_LINK_DATA_ERROR',
      message: 'Network timeout',
    });

    await expect(fetchLinkData('https://nta.tapp.so?t=abc')).resolves.toEqual({
      error: true,
      message: 'Network timeout',
      tappUrl: undefined,
      attrTappUrl: undefined,
      influencer: undefined,
      data: {},
      isFirstSession: false,
      deepLink: 'https://nta.tapp.so?t=abc',
    });
  });

  it('preserves INVALID_URL as a rejected programmer-input error', async () => {
    getMockNativeModule().fetchLinkData.mockRejectedValueOnce({
      code: 'INVALID_URL',
      message: 'The provided deepLink is not a valid URL',
    });

    await expect(fetchLinkData('not-a-url')).rejects.toMatchObject({
      code: 'INVALID_URL',
    });
  });

  it('normalizes fetchOriginLinkData runtime rejection into an error response', async () => {
    getMockNativeModule().fetchOriginLinkData.mockRejectedValueOnce({
      code: 'FETCH_ORIGINAL_LINK_DATA_ERROR',
      message: 'No network',
    });

    await expect(fetchOriginLinkData()).resolves.toEqual({
      error: true,
      message: 'No network',
      tappUrl: undefined,
      attrTappUrl: undefined,
      influencer: undefined,
      data: {},
      isFirstSession: false,
    });
  });

  it('does not call native simulateTestEvent (disabled API)', () => {
    const nativeModule = getMockNativeModule();
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

    simulateTestEvent();

    expect(nativeModule.simulateTestEvent).not.toHaveBeenCalled();
    expect(consoleSpy).toHaveBeenCalledWith(
      '[android] Method "simulateTestEvent" is not supported.'
    );

    consoleSpy.mockRestore();
  });
});
