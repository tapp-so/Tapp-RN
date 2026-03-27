type EventsModule = typeof import('../events');

const loadEventsModule = (platform: 'ios' | 'android') => {
  const emitterAddListener = jest.fn();
  const emitterCtor = jest.fn();
  const subscription = { remove: jest.fn() };

  emitterAddListener.mockReturnValue(subscription);

  jest.resetModules();
  jest.doMock('react-native', () => {
    const tappEventEmitterModule = { moduleName: 'TappEventEmitter' };
    const comTappSoSdkModule = {
      addListener: jest.fn(),
      removeListeners: jest.fn(),
    };

    class NativeEventEmitter {
      constructor(module: unknown) {
        emitterCtor(module);
      }

      addListener(eventName: string, listener: (...args: unknown[]) => void) {
        return emitterAddListener(eventName, listener);
      }
    }

    return {
      Platform: { OS: platform },
      NativeModules: {
        TappEventEmitter: tappEventEmitterModule,
        ComTappSoSdk: comTappSoSdkModule,
      },
      NativeEventEmitter,
      TurboModuleRegistry: {
        getEnforcing: jest.fn(() => comTappSoSdkModule),
      },
    };
  });

  let eventsModule!: EventsModule;
  jest.isolateModules(() => {
    eventsModule = require('../events') as EventsModule;
  });

  return { eventsModule, emitterAddListener, emitterCtor, subscription };
};

describe('events listeners', () => {
  it('registers deferred listener with onDeferredLinkReceived', () => {
    const listener = jest.fn();
    const { eventsModule, emitterAddListener, subscription } =
      loadEventsModule('ios');

    const result = eventsModule.addDeferredLinkListener(listener);

    expect(emitterAddListener).toHaveBeenCalledWith(
      'onDeferredLinkReceived',
      listener
    );
    expect(result).toBe(subscription);
  });

  it('registers fail-resolving listener with onDidFailResolvingURL', () => {
    const listener = jest.fn();
    const { eventsModule, emitterAddListener, subscription } =
      loadEventsModule('android');

    const result = eventsModule.addDidFailResolvingURLListener(listener);

    expect(emitterAddListener).toHaveBeenCalledWith(
      'onDidFailResolvingURL',
      listener
    );
    expect(result).toBe(subscription);
  });

  it('initializes iOS emitter with TappEventEmitter native module', () => {
    const { emitterCtor } = loadEventsModule('ios');
    expect(emitterCtor).toHaveBeenCalledWith(
      expect.objectContaining({ moduleName: 'TappEventEmitter' })
    );
  });
});
