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
} from 'com-tapp-so-sdk';
import { useEffect, useState } from 'react';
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

export default function App() {
  const [influencer, setInfluencer] = useState('');
  const [testUrl, setTestUrl] = useState(
    'https://nta.staging.tapp.so?t=mH1PtgOS'
  );

  useEffect(() => {
    start({
      authToken: '16|UH7onZ80DAC6AuIHLNGGYy80kFAViP5TELjVbWJT11134e3c',
      env: 'SANDBOX',
      tappToken: 'A6zwAAy6EW',
    });

    const subscription = addDeferredLinkListener((linkData) => {
      console.log('Deferred link data received:', linkData);
      // Handle the link data, e.g. navigate based on linkData.tappUrl
      Alert.alert('Deferred link data received:', JSON.stringify(linkData));
    });

    const testSubscription = addTestListener((data) => {
      Alert.alert('Test listener received:', data.test);
      console.log('Test event received:', data);
    });

    const didFailResolvingURLSubscription = addDidFailResolvingURLListener(
      (data) => {
        Alert.alert('Fail Resolving URL:', data.error);
      }
    );

    return () => {
      subscription.remove();
      didFailResolvingURLSubscription.remove();
      testSubscription.remove();
    };
  }, []);

  useEffect(() => {
    // Set a timeout to call simulateTestEvent after 5 seconds
    const timer = setTimeout(() => {
      simulateTestEvent();
      console.log('simulateTestEvent() has been called');
    }, 10000);
    return () => clearTimeout(timer);
  }, []);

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

          <Section title="Debug Tools">
            <Text style={styles.description}>
              Simulate an incoming test event from the native side.
            </Text>
            <CustomButton
              title="Simulate Native Event"
              onPress={() => simulateTestEvent()}
              variant="outline"
            />
            <View style={styles.spacer} />
            <Text style={styles.description}>
              iOS only: Simulate deferred link event.
            </Text>
            <CustomButton
              title="Simulate Deferred Link (iOS)"
              onPress={() => {
                simulateDeferredLink({
                  tappUrl: 'tapp://simulated-test',
                  influencer: 'test_influencer',
                  isFirstSession: true,
                });
                Alert.alert(
                  'Simulated',
                  'Deferred link event sent (check listener)'
                );
              }}
              variant="secondary"
            />
            <View style={styles.spacer} />
            <Text style={styles.description}>
              iOS only: Simulate fail resolving URL event.
            </Text>
            <CustomButton
              title="Simulate Fail Resolving (iOS)"
              onPress={() => {
                simulateFailResolving(
                  'tapp://invalid-link',
                  'Simulated error for testing'
                );
                Alert.alert(
                  'Simulated',
                  'Fail resolving event sent (check listener)'
                );
              }}
              variant="danger"
            />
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
  footer: {
    alignItems: 'center',
    marginTop: 10,
  },
  footerText: {
    fontSize: 12,
    color: '#9CA3AF',
  },
});
