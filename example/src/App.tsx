import {
  start,
  url,
  handleTappEvent,
  simulateTestEvent,
  simulateDeferredLink,
  simulateFailResolving,
  shouldProcess,
  fetchLinkData,
  fetchOriginLinkData,
} from '../../src';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  TextInput,
  TouchableOpacity,
  View,
  StatusBar,
  Platform,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  addDeferredLinkListener,
  addDidFailResolvingURLListener,
  addTestListener,
} from '../../src/events';
import { EventAction } from '../../src/Types';

const SAMPLE_AUTH_TOKEN = '<YOUR_AUTH_TOKEN>';
const SAMPLE_TAPP_TOKEN = '<YOUR_TAPP_TOKEN>';
const SAMPLE_DEEP_LINK = 'https://example.com';

const Section = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <View style={styles.card}>
    <Text style={styles.cardTitle}>{title}</Text>
    {children}
  </View>
);

const CustomButton = ({
  title,
  onPress,
  variant = 'primary',
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
}) => {
  let backgroundColor = '#4F46E5'; // Default Primary (Indigo)
  let textColor = '#FFFFFF';
  let borderWidth = 0;
  let borderColor = 'transparent';

  switch (variant) {
    case 'secondary':
      backgroundColor = '#10B981'; // Emerald
      break;
    case 'outline':
      backgroundColor = 'transparent';
      textColor = '#4F46E5';
      borderWidth = 1.5;
      borderColor = '#4F46E5';
      break;
    case 'danger':
      backgroundColor = '#EF4444'; // Red
      break;
  }

  return (
    <TouchableOpacity
      style={[styles.button, { backgroundColor, borderWidth, borderColor }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Text style={[styles.buttonText, { color: textColor }]}>{title}</Text>
    </TouchableOpacity>
  );
};

type ListenerSubscription = { remove: () => void };
type HarnessEvent = {
  id: number;
  at: string;
  type: string;
  message: string;
};

export default function App() {
  const [influencer, setInfluencer] = useState('');
  const [testUrl, setTestUrl] = useState(SAMPLE_DEEP_LINK);
  const [listenersAttached, setListenersAttached] = useState(false);
  const [deferredEvents, setDeferredEvents] = useState(0);
  const [failEvents, setFailEvents] = useState(0);
  const [testEvents, setTestEvents] = useState(0);
  const [lastDeferredPayload, setLastDeferredPayload] = useState('None yet');
  const [harnessEvents, setHarnessEvents] = useState<HarnessEvent[]>([]);
  const supportsDeferredSimulation =
    Platform.OS === 'ios' || Platform.OS === 'android';
  const subscriptionsRef = useRef<{
    deferred?: ListenerSubscription;
    fail?: ListenerSubscription;
    test?: ListenerSubscription;
  }>({});
  const scenarioTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const eventIdRef = useRef(0);

  const appendHarnessEvent = useCallback((type: string, message: string) => {
    const id = ++eventIdRef.current;
    const at = new Date().toLocaleTimeString();
    setHarnessEvents((previous) =>
      [{ id, at, type, message }, ...previous].slice(0, 20)
    );
  }, []);

  const detachListeners = useCallback(() => {
    subscriptionsRef.current.deferred?.remove();
    subscriptionsRef.current.fail?.remove();
    subscriptionsRef.current.test?.remove();
    subscriptionsRef.current = {};
    setListenersAttached(false);
  }, []);

  const attachListeners = useCallback(() => {
    if (subscriptionsRef.current.deferred) {
      appendHarnessEvent(
        'system',
        'Attach skipped: listeners already attached'
      );
      return;
    }

    const deferredSubscription = addDeferredLinkListener((linkData) => {
      setDeferredEvents((value) => value + 1);
      const payload = JSON.stringify(linkData, null, 2);
      setLastDeferredPayload(payload);
      appendHarnessEvent('deferred', payload);
    });

    const failSubscription = addDidFailResolvingURLListener((data) => {
      setFailEvents((value) => value + 1);
      appendHarnessEvent('fail', `${data.url} | ${data.error}`);
    });

    const testSubscription = addTestListener((data) => {
      setTestEvents((value) => value + 1);
      appendHarnessEvent('test', data.test);
    });

    subscriptionsRef.current = {
      deferred: deferredSubscription as ListenerSubscription,
      fail: failSubscription as ListenerSubscription,
      test: testSubscription as ListenerSubscription,
    };
    setListenersAttached(true);
    appendHarnessEvent('system', 'Listeners attached');
  }, [appendHarnessEvent]);

  const clearHarness = useCallback(() => {
    setDeferredEvents(0);
    setFailEvents(0);
    setTestEvents(0);
    setLastDeferredPayload('None yet');
    setHarnessEvents([]);
    appendHarnessEvent('system', 'Harness counters reset');
  }, [appendHarnessEvent]);

  const runBufferedDeferredScenario = () => {
    if (!supportsDeferredSimulation) {
      Alert.alert(
        'Unavailable',
        'Buffered deferred simulation is only available on iOS/Android.'
      );
      return;
    }

    if (scenarioTimeoutRef.current) {
      clearTimeout(scenarioTimeoutRef.current);
      scenarioTimeoutRef.current = null;
    }

    detachListeners();
    appendHarnessEvent(
      'scenario',
      'Buffered deferred test started: listeners detached'
    );

    simulateDeferredLink({
      tappUrl: 'tapp://buffered-scenario',
      attrTappUrl: 'tapp://buffered-scenario/attr',
      influencer: 'buffered_scenario',
      isFirstSession: true,
      data: {
        scenario: 'buffered_deferred',
        createdAt: new Date().toISOString(),
      },
    });
    appendHarnessEvent(
      'scenario',
      'Deferred event emitted while listeners detached'
    );

    scenarioTimeoutRef.current = setTimeout(() => {
      attachListeners();
      appendHarnessEvent(
        'scenario',
        'Listeners reattached after 1.5s (check if buffered event was delivered)'
      );
      scenarioTimeoutRef.current = null;
    }, 1500);
  };

  const runBufferedFailScenario = () => {
    if (!supportsDeferredSimulation) {
      Alert.alert(
        'Unavailable',
        'Buffered fail simulation is only available on iOS/Android.'
      );
      return;
    }

    if (scenarioTimeoutRef.current) {
      clearTimeout(scenarioTimeoutRef.current);
      scenarioTimeoutRef.current = null;
    }

    detachListeners();
    appendHarnessEvent(
      'scenario',
      'Buffered fail test started: listeners detached'
    );

    simulateFailResolving(
      'tapp://buffered-fail',
      'Buffered fail scenario before reattach'
    );
    appendHarnessEvent(
      'scenario',
      'Fail event emitted while listeners detached'
    );

    scenarioTimeoutRef.current = setTimeout(() => {
      attachListeners();
      appendHarnessEvent(
        'scenario',
        'Listeners reattached after 1.5s (check if buffered fail was delivered)'
      );
      scenarioTimeoutRef.current = null;
    }, 1500);
  };

  const handleSimulateDeferred = () => {
    if (!supportsDeferredSimulation) {
      Alert.alert(
        'Unavailable',
        'simulateDeferredLink is only available on iOS/Android.'
      );
      return;
    }
    simulateDeferredLink({
      tappUrl: 'tapp://manual-simulated',
      attrTappUrl: 'tapp://manual-simulated/attr',
      influencer: 'manual_test',
      isFirstSession: true,
      data: {
        scenario: 'manual_deferred',
        createdAt: new Date().toISOString(),
      },
    });
    appendHarnessEvent('scenario', 'Manual deferred simulation triggered');
  };

  const handleSimulateFail = () => {
    if (!supportsDeferredSimulation) {
      Alert.alert(
        'Unavailable',
        'simulateFailResolving is only available on iOS/Android.'
      );
      return;
    }
    simulateFailResolving('tapp://manual-fail', 'Manual fail simulation');
    appendHarnessEvent('scenario', 'Manual fail simulation triggered');
  };

  const handleSimulateNativeTestEvent = () => {
    simulateTestEvent();
    appendHarnessEvent('scenario', 'simulateTestEvent called');
  };

  useEffect(() => {
    start({
      authToken: SAMPLE_AUTH_TOKEN,
      env: 'SANDBOX',
      tappToken: SAMPLE_TAPP_TOKEN,
    });
    appendHarnessEvent('system', 'SDK started');

    attachListeners();

    return () => {
      if (scenarioTimeoutRef.current) {
        clearTimeout(scenarioTimeoutRef.current);
      }
      detachListeners();
    };
  }, [appendHarnessEvent, attachListeners, detachListeners]);

  const handleGenerateUrl = async () => {
    if (!influencer.trim()) {
      Alert.alert('Error', 'Please enter an influencer name.');
      return;
    }
    try {
      const result = await url(influencer, 'test_ad_group', 'test_creative', {
        campaign: 'test_campaign',
        source: 'example_app',
      });
      Alert.alert('Success', `Generated URL: ${result}`);
    } catch (error: any) {
      console.error('Error generating URL:', error);
      Alert.alert('Error', error.message || 'An unexpected error occurred.');
    }
  };

  const handleTestTappEvent = async () => {
    try {
      const result = await handleTappEvent({
        eventAction: EventAction.TAPP_ADD_TO_WISHLIST,
        metadata: {
          success: true,
          price: 10.342,
          count: 3,
          currency: 'EUR',
        },
      });
      Alert.alert('Success', result);
    } catch (error: any) {
      console.error('Error handling Tapp event:', error);
      Alert.alert('Error', error.message || 'An unexpected error occurred.');
    }
  };

  const handleCustomTestTappEvent = async () => {
    try {
      const result = await handleTappEvent({
        eventAction: EventAction.CUSTOM,
        customValue: 'custom_value_example_sdk',
      });
      Alert.alert('Success', result);
    } catch (error: any) {
      console.error('Error handling Tapp event:', error);
      Alert.alert('Error', error.message || 'An unexpected error occurred.');
    }
  };

  const handleShouldProcess = async () => {
    try {
      console.log('testUrl', testUrl);
      const result = await shouldProcess(testUrl);
      console.log('result', result);
      Alert.alert('Result', `Should Process: ${result}`);
    } catch (error: any) {
      console.error('Error checking shouldProcess:', error);
      Alert.alert('Error', error.message || 'An unexpected error occurred.');
    }
  };

  const handleFetchLinkData = async () => {
    try {
      const result = await fetchLinkData(testUrl);
      Alert.alert('Fetch Link Data', JSON.stringify(result, null, 2));
      console.log('Fetch Link Data Result:', result);
    } catch (error: any) {
      console.error('Error fetching link data:', error);
      Alert.alert('Error', error.message || 'An unexpected error occurred.');
    }
  };

  const handleFetchOriginLinkData = async () => {
    try {
      const result = await fetchOriginLinkData();
      Alert.alert('Fetch Origin Link Data', JSON.stringify(result, null, 2));
      console.log('Fetch Origin Link Data Result:', result);
    } catch (error: any) {
      console.error('Error fetching origin link data:', error);
      Alert.alert('Error', error.message || 'An unexpected error occurred.');
    }
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <StatusBar barStyle="dark-content" backgroundColor="#F5F7FA" />
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.contentContainer}
        >
          <View style={styles.header}>
            <Text style={styles.title}>Tapp SDK</Text>
            <Text style={styles.headerSubtitle}>Integration Example</Text>
          </View>

          <Section title="Affiliate Generation">
            <Text style={styles.label}>Influencer Name</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. johndoe"
              placeholderTextColor="#9CA3AF"
              value={influencer}
              onChangeText={setInfluencer}
            />
            <CustomButton
              title="Generate URL"
              onPress={handleGenerateUrl}
              variant="primary"
            />
          </Section>

          <Section title="Event Testing">
            <CustomButton
              title="Trigger 'Add to Wishlist'"
              onPress={handleTestTappEvent}
              variant="secondary"
            />
            <View style={styles.spacer} />
            <CustomButton
              title="Trigger Custom Event"
              onPress={handleCustomTestTappEvent}
              variant="secondary"
            />
          </Section>

          <Section title="Deep Link Check">
            <Text style={styles.label}>Test URL</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Enter URL to check"
              placeholderTextColor="#9CA3AF"
              value={testUrl}
              onChangeText={setTestUrl}
            />
            <CustomButton
              title="Check shouldProcess"
              onPress={handleShouldProcess}
              variant="primary"
            />
            <View style={styles.spacer} />
            <CustomButton
              title="Fetch Link Data"
              onPress={handleFetchLinkData}
              variant="primary"
            />
            <View style={styles.spacer} />
            <CustomButton
              title="Fetch Origin Link Data"
              onPress={handleFetchOriginLinkData}
              variant="primary"
            />
          </Section>

          <Section title="Listener Verification Harness">
            <Text style={styles.description}>
              Use this section to verify deferred/fail/test listener delivery,
              buffering, and attach timing without changing SDK code.
            </Text>
            <View style={styles.statusRow}>
              <Text style={styles.label}>Listener status</Text>
              <View
                style={[
                  styles.statusChip,
                  listenersAttached
                    ? styles.statusChipOn
                    : styles.statusChipOff,
                ]}
              >
                <Text style={styles.statusChipText}>
                  {listenersAttached ? 'ATTACHED' : 'DETACHED'}
                </Text>
              </View>
            </View>

            <Text style={styles.metricsText}>
              Deferred: {deferredEvents} | Fail: {failEvents} | Test:{' '}
              {testEvents}
            </Text>
            <View style={styles.spacer} />

            <CustomButton
              title="Attach Listeners"
              onPress={attachListeners}
              variant="primary"
            />
            <View style={styles.spacer} />
            <CustomButton
              title="Detach Listeners"
              onPress={() => {
                detachListeners();
                appendHarnessEvent('system', 'Listeners detached by user');
              }}
              variant="outline"
            />
            <View style={styles.spacer} />
            <CustomButton
              title="Reset Harness Counters"
              onPress={clearHarness}
              variant="outline"
            />
            <View style={styles.spacer} />
            <CustomButton
              title="Simulate Test Event"
              onPress={handleSimulateNativeTestEvent}
              variant="secondary"
            />
            <View style={styles.spacer} />
            <CustomButton
              title="Simulate Deferred (iOS/Android)"
              onPress={handleSimulateDeferred}
              variant="secondary"
            />
            <View style={styles.spacer} />
            <CustomButton
              title="Simulate Fail Resolving (iOS/Android)"
              onPress={handleSimulateFail}
              variant="danger"
            />
            <View style={styles.spacer} />
            <CustomButton
              title="Run Buffered Deferred Test (iOS/Android)"
              onPress={runBufferedDeferredScenario}
              variant="primary"
            />
            <View style={styles.spacer} />
            <CustomButton
              title="Run Buffered Fail Test (iOS/Android)"
              onPress={runBufferedFailScenario}
              variant="primary"
            />

            <View style={styles.payloadBox}>
              <Text style={styles.payloadTitle}>Last Deferred Payload</Text>
              <Text style={styles.payloadText}>{lastDeferredPayload}</Text>
            </View>

            <View style={styles.logBox}>
              <Text style={styles.payloadTitle}>Recent Harness Events</Text>
              {harnessEvents.length === 0 ? (
                <Text style={styles.payloadText}>No events captured yet.</Text>
              ) : (
                harnessEvents.map((entry) => (
                  <Text key={entry.id} style={styles.logLine}>
                    [{entry.at}] {entry.type}: {entry.message}
                  </Text>
                ))
              )}
            </View>
          </Section>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Tapp SDK v1.0.0</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 24,
    alignItems: 'center',
    marginTop: Platform.OS === 'android' ? 20 : 0,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: '#1F2937',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#6B7280',
    fontWeight: '500',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 3.84,
    elevation: 3, // Android shadow
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  textInput: {
    height: 50,
    backgroundColor: '#F9FAFB',
    borderColor: '#E5E7EB',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: '#1F2937',
    marginBottom: 16,
  },
  button: {
    height: 50,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  spacer: {
    height: 12,
  },
  description: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
    lineHeight: 20,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusChip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  statusChipOn: {
    backgroundColor: '#D1FAE5',
  },
  statusChipOff: {
    backgroundColor: '#FEE2E2',
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: 0.4,
  },
  metricsText: {
    fontSize: 13,
    color: '#374151',
    marginBottom: 8,
    fontWeight: '600',
  },
  payloadBox: {
    marginTop: 16,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  payloadTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 6,
  },
  payloadText: {
    fontSize: 12,
    lineHeight: 18,
    color: '#475569',
    fontFamily: Platform.select({
      ios: 'Menlo',
      android: 'monospace',
      default: 'monospace',
    }),
  },
  logBox: {
    marginTop: 12,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 12,
  },
  logLine: {
    fontSize: 11,
    lineHeight: 16,
    color: '#E2E8F0',
    fontFamily: Platform.select({
      ios: 'Menlo',
      android: 'monospace',
      default: 'monospace',
    }),
    marginBottom: 4,
  },
  footer: {
    alignItems: 'center',
    marginTop: 10,
  },
  footerText: {
    fontSize: 12,
    color: '#9CA3AF',
  },
});
