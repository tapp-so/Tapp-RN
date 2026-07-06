#import "ComTappSoSdk.h"
#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>

#import <Tapp/Tapp-Swift.h>
#import <Tapp/Tapp-umbrella.h>

#import <TappNetworking/Tapp-Networking-umbrella.h>

//
// For legacy builds, implement the renamed callback wrapper only in this file,
// so that its symbols are defined only once.
//
#if !defined(RCT_NEW_ARCH_ENABLED)
@implementation CTEventEmitterCallbackWrapper
// No additional implementation needed.
@end
#endif

//-------------------------------------------------------------
// MARK: - Internal TappEventEmitter
// This module sends events from native to JS.
//-------------------------------------------------------------
@interface TappEventEmitter : RCTEventEmitter <RCTBridgeModule>
+ (instancetype)shared;
- (void)emitOrBuffer:(NSString *)eventName body:(id)body;
@end

static NSString * const kOnDeferredLinkReceived = @"onDeferredLinkReceived";
static NSString * const kOnDidFailResolvingURL = @"onDidFailResolvingURL";
static NSString * const kOnTestListener = @"onTestListener";
static TappEventEmitter *sharedInstance = nil;

@implementation TappEventEmitter {
  BOOL _hasListeners;
  NSMutableArray<NSDictionary *> *_pendingEvents;
}

RCT_EXPORT_MODULE(TappEventEmitter);

- (instancetype)init {
  if ((self = [super init])) {
    sharedInstance = self;
    _pendingEvents = [NSMutableArray new];
    _hasListeners = NO;
  }
  return self;
}

+ (instancetype)shared {
  return sharedInstance;
}

+ (BOOL)requiresMainQueueSetup {
  return YES;
}

- (NSArray<NSString *> *)supportedEvents {
  return @[kOnDeferredLinkReceived, kOnDidFailResolvingURL, kOnTestListener];
}

- (void)startObserving {
  _hasListeners = YES;
  [self flushEvents];
}

- (void)stopObserving {
  _hasListeners = NO;
}

- (void)emitOrBuffer:(NSString *)eventName body:(id)body {
  // Ensure main thread for safety, as listeners are JS-side
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self->_hasListeners) {
      [self sendEventWithName:eventName body:body];
    } else {
      [self->_pendingEvents addObject:@{@"name": eventName, @"body": body ?: [NSNull null]}];
      // Keep buffer small (last 5 events) to avoid memory issues if listeners never attach
      if (self->_pendingEvents.count > 5) {
        [self->_pendingEvents removeObjectAtIndex:0];
      }
    }
  });
}

- (void)flushEvents {
  dispatch_async(dispatch_get_main_queue(), ^{
    for (NSDictionary *event in self->_pendingEvents) {
      [self sendEventWithName:event[@"name"] body:event[@"body"]];
    }
    [self->_pendingEvents removeAllObjects];
  });
}

@end

//-------------------------------------------------------------
// MARK: - ComTappSoSdk Implementation
// This is your main native module bridging file.
//-------------------------------------------------------------
@implementation ComTappSoSdk

RCT_EXPORT_MODULE(ComTappSoSdk);

+ (BOOL)requiresMainQueueSetup {
#if defined(RCT_NEW_ARCH_ENABLED)
  NSLog(@"[ComTappSoSdk] Using **New Architecture** (TurboModule)");
#else
  NSLog(@"[ComTappSoSdk] Using **Old Architecture** (Classic Bridge)");
#endif
  return YES;
}

#if defined(RCT_NEW_ARCH_ENABLED)
- (std::shared_ptr<facebook::react::TurboModule>)
getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params {
  return std::make_shared<facebook::react::NativeComTappSoSdkSpecJSI>(params);
}
#endif

#if defined(RCT_NEW_ARCH_ENABLED)
RCT_EXPORT_METHOD(shouldProcess:(NSString *)deepLink
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
  NSURL *url = [NSURL URLWithString:deepLink];
  if (!url) {
    NSLog(@"[ComTappSoSdk] shouldProcess received an invalid URL");
    resolve(@(NO));
    return;
  }
  BOOL result = [Tapp shouldProcessWithUrl:url];
  NSLog(@"[ComTappSoSdk] shouldProcess result: %@", result ? @"YES" : @"NO");
  resolve(@(result));
}
#else
RCT_EXPORT_METHOD(shouldProcess:(NSString *)deepLink
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  NSLog(@"[ComTappSoSdk - OLD ARCH] shouldProcess called; deeplink present: %@", deepLink.length > 0 ? @"YES" : @"NO");
  NSURL *url = [NSURL URLWithString:deepLink];
  if (!url) {
    NSLog(@"[ComTappSoSdk - OLD ARCH] Invalid URL => resolving false");
    resolve(@(NO));
    return;
  }
  BOOL result = [Tapp shouldProcessWithUrl:url];
  NSLog(@"[ComTappSoSdk - OLD ARCH] shouldProcess => %@", result ? @"YES" : @"NO");
  resolve(@(result));
}
#endif

RCT_EXPORT_METHOD(start:(NSString *)authToken
                  env:(NSString *)env
             tappToken:(NSString *)tappToken) {
  NSLog(@"[ComTappSoSdk] start called; authToken present: %@, tappToken present: %@", authToken.length > 0 ? @"YES" : @"NO", tappToken.length > 0 ? @"YES" : @"NO");
  NSString *bundleId = [[NSBundle mainBundle] bundleIdentifier];
  TappConfiguration *config = [[TappConfiguration alloc]
                               initWithAuthToken:authToken
                                        env:env
                                  tappToken:tappToken
                               affiliateName:@"tapp"
                                    bundleID:bundleId];
  [Tapp startWithConfig:config delegate:self];
}

RCT_EXPORT_METHOD(url:(NSString *)influencer
                  adGroup:(NSString *)adGroup
                 creative:(NSString *)creative
                     data:(NSDictionary *)data
                 resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
  AffiliateURLConfiguration *config = [[AffiliateURLConfiguration alloc]
                                       initWithInfluencer:influencer
                                              adgroup:adGroup
                                             creative:creative
                                                 data:data];
  [Tapp urlWithConfig:config completion:^(GeneratedURLResponse * _Nullable response, NSError * _Nullable error) {
    if (error) {
      reject(@"URL_ERROR", error.localizedDescription, error);
    } else if (response) {
      resolve(response.url.absoluteString);
    } else {
      reject(@"URL_ERROR", @"Unexpected error: response is nil", nil);
    }
  }];
}

RCT_EXPORT_METHOD(handleTappEvent:(double)eventAction
                  customValue:(NSString *)customValue
                  metadata:(NSDictionary *)metadata
                      resolve:(RCTPromiseResolveBlock)resolve
                       reject:(RCTPromiseRejectBlock)reject) {
  @try {
    NSString *eventActionName = nil;
    if (eventAction == 0) {
      eventActionName = (customValue.length > 0 ? customValue : @"custom_event_autogenerated");
    } else {
      eventActionName = [self mapEventAction:eventAction];
    }
    if (!eventActionName) {
      reject(@"INVALID_ACTION", [NSString stringWithFormat:@"Invalid event action: %.2f", eventAction], nil);
      return;
    }
    TappEvent *event = [[TappEvent alloc] initWithEventActionName:eventActionName metadata:metadata];
    NSLog(@"[ComTappSoSdk] handleTappEvent called; action: %.0f, metadata key count: %lu", eventAction, (unsigned long)metadata.count);
    [Tapp handleTappEventWithEvent:event];
    resolve([NSString stringWithFormat:@"Tapp event handled: %f", eventAction]);
  }
  @catch (NSException *exception) {
    reject(@"HANDLE_EVENT_ERROR", exception.reason, nil);
  }
}

// Helper method to convert TappDeferredLinkData to a JSON-safe NSDictionary
// Returns a cross-platform consistent object that matches Android's response format
- (NSDictionary *)dictionaryFromLinkData:(TappDeferredLinkData *)linkData {
  if (!linkData) {
    // Return empty/default state (no error, just no data)
    return @{
      @"error": @(NO),
      @"message": [NSNull null],
      @"tappUrl": [NSNull null],
      @"attrTappUrl": [NSNull null],
      @"influencer": [NSNull null],
      @"data": @{},
      @"isFirstSession": @(NO)
    };
  }
  NSDictionary *result = @{
    @"error": @(NO),
    @"message": [NSNull null],
    @"tappUrl": linkData.tappURL.absoluteString ?: [NSNull null],
    @"attrTappUrl": linkData.attributedTappURL.absoluteString ?: [NSNull null],
    @"influencer": linkData.influencer ?: [NSNull null],
    @"data": linkData.data ?: @{},
    @"isFirstSession": @(linkData.isFirstSession)
  };
  NSLog(@"[ComTappSoSdk] link data received; data key count: %lu, tapp URL present: %@, attributed URL present: %@", (unsigned long)linkData.data.count, linkData.tappURL ? @"YES" : @"NO", linkData.attributedTappURL ? @"YES" : @"NO");
  return result;
}

// Helper to create an error response object (matches Android format)
- (NSDictionary *)errorResponseWithMessage:(NSString *)message {
  return @{
    @"error": @(YES),
    @"message": message ?: @"Unknown error",
    @"tappUrl": [NSNull null],
    @"attrTappUrl": [NSNull null],
    @"influencer": [NSNull null],
    @"data": @{},
    @"isFirstSession": @(NO)
  };
}

RCT_EXPORT_METHOD(fetchLinkData:(NSString *)deepLink
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
  // ONLY reject for invalid JS input (programmer error, not SDK state)
  NSURL *url = [NSURL URLWithString:deepLink];
  if (!url) {
    reject(@"INVALID_URL", @"The provided deepLink is not a valid URL", nil);
    return;
  }
  
  [Tapp fetchLinkDataFor:url completion:^(TappDeferredLinkData * _Nullable linkData, NSError * _Nullable error) {
    if (error) {
      // SDK/service error → resolve with error object (matches Android)
      NSLog(@"[ComTappSoSdk] fetchLinkData SDK error; code: %ld", (long)error.code);
      NSDictionary *errorResponse = [self errorResponseWithMessage:error.localizedDescription];
      resolve(errorResponse);
    } else if (linkData) {
      // Success → resolve with data
      NSDictionary *dict = [self dictionaryFromLinkData:linkData];
      resolve(dict);
    } else {
      // No data, no error → resolve with empty state
      NSLog(@"[ComTappSoSdk] fetchLinkData returned nil data without error");
      NSDictionary *emptyResponse = [self dictionaryFromLinkData:nil];
      resolve(emptyResponse);
    }
  }];
}

RCT_EXPORT_METHOD(fetchOriginLinkData:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
  [Tapp fetchOriginLinkDataWithCompletion:^(TappDeferredLinkData * _Nullable linkData, NSError * _Nullable error) {
    if (error) {
      // SDK/service error → resolve with error object (matches Android)
      NSLog(@"[ComTappSoSdk] fetchOriginLinkData SDK error; code: %ld", (long)error.code);
      NSDictionary *errorResponse = [self errorResponseWithMessage:error.localizedDescription];
      resolve(errorResponse);
    } else if (linkData) {
      // Success → resolve with data
      NSDictionary *dict = [self dictionaryFromLinkData:linkData];
      resolve(dict);
    } else {
      // No data, no error → resolve with empty state
      NSLog(@"[ComTappSoSdk] fetchOriginLinkData returned nil data without error");
      NSDictionary *emptyResponse = [self dictionaryFromLinkData:nil];
      resolve(emptyResponse);
    }
  }];
}

RCT_EXPORT_METHOD(simulateTestEvent) {
  NSLog(@"[ComTappSoSdk] simulateTestEvent is unsupported on iOS");
}

// DEBUG-only: Simulate a deferred link event for testing
// This should only be used in development for verifying event delivery
RCT_EXPORT_METHOD(simulateDeferredLink:(NSDictionary *)payload) {
#ifdef DEBUG
  // Guard against nil payload from JS
  NSDictionary *safePayload = payload ?: @{};
  NSLog(@"[ComTappSoSdk] simulateDeferredLink called; payload key count: %lu", (unsigned long)safePayload.count);
  
  // Build result on main thread to avoid any thread issues
  dispatch_async(dispatch_get_main_queue(), ^{
    NSDictionary *result = @{
      @"error": @(NO),
      @"message": [NSNull null],
      @"tappUrl": safePayload[@"tappUrl"] ?: @"tapp://simulated",
      @"attrTappUrl": safePayload[@"attrTappUrl"] ?: @"tapp://simulated/attributed",
      @"influencer": safePayload[@"influencer"] ?: @"test_influencer",
      @"data": safePayload[@"data"] ?: @{},
      @"isFirstSession": safePayload[@"isFirstSession"] ?: @(YES)
    };
    
    TappEventEmitter *emitter = [TappEventEmitter shared];
    if (emitter) {
      [emitter emitOrBuffer:kOnDeferredLinkReceived body:result];
      NSLog(@"[ComTappSoSdk] simulateDeferredLink emitted successfully");
    } else {
      NSLog(@"[ComTappSoSdk] simulateDeferredLink: No emitter available");
    }
  });
#else
  NSLog(@"[ComTappSoSdk] simulateDeferredLink is only available in DEBUG builds");
#endif
}

// DEBUG-only: Simulate a fail resolving URL event for testing
RCT_EXPORT_METHOD(simulateFailResolving:(NSString *)url errorMessage:(NSString *)errorMessage) {
#ifdef DEBUG
  // Guard against nil values from JS
  NSString *safeUrl = url ?: @"tapp://unknown";
  NSString *safeError = errorMessage ?: @"Simulated error for testing";
  NSLog(@"[ComTappSoSdk] simulateFailResolving called; URL present: %@, error present: %@", safeUrl.length > 0 ? @"YES" : @"NO", safeError.length > 0 ? @"YES" : @"NO");
  
  // Build result and emit on main thread
  dispatch_async(dispatch_get_main_queue(), ^{
    NSDictionary *result = @{
      @"url": safeUrl,
      @"error": safeError
    };
    
    TappEventEmitter *emitter = [TappEventEmitter shared];
    if (emitter) {
      [emitter emitOrBuffer:kOnDidFailResolvingURL body:result];
      NSLog(@"[ComTappSoSdk] simulateFailResolving emitted successfully");
    } else {
      NSLog(@"[ComTappSoSdk] simulateFailResolving: No emitter available");
    }
  });
#else
  NSLog(@"[ComTappSoSdk] simulateFailResolving is only available in DEBUG builds");
#endif
}

// ----------------------------------------------------------------------
// (Keep all existing methods below unchanged.)
// ----------------------------------------------------------------------


#pragma mark - TappDelegate Methods

// Helper to get the TappEventEmitter shared instance.
// In New Architecture, we must only use the shared static instance.
// Using self.bridge or moduleForClass causes EXC_BAD_ACCESS crashes.
- (TappEventEmitter *)ensureEmitter {
  TappEventEmitter *emitter = [TappEventEmitter shared];
  if (!emitter) {
    NSLog(@"[ComTappSoSdk] WARNING: TappEventEmitter shared instance not yet available");
  }
  return emitter;
}

#pragma mark - TappDelegate Methods

- (void)didOpenApplicationWith:(TappDeferredLinkData *)data {
  NSDictionary *result = [self dictionaryFromLinkData:data];
  dispatch_async(dispatch_get_main_queue(), ^{
    TappEventEmitter *emitter = [self ensureEmitter];
    if (emitter) {
      [emitter emitOrBuffer:kOnDeferredLinkReceived body:result];
    } else {
      NSLog(@"[ComTappSoSdk] ERROR: TappEventEmitter unavailable, event dropped");
    }
  });
}

- (void)didFailResolvingURLWithUrl:(NSURL *)url error:(NSError *)error {
  NSDictionary *result = @{
    @"url": url.absoluteString ?: @"",
    @"error": error.localizedDescription ?: @""
  };
  dispatch_async(dispatch_get_main_queue(), ^{
    TappEventEmitter *emitter = [self ensureEmitter];
    if (emitter) {
      [emitter emitOrBuffer:kOnDidFailResolvingURL body:result];
    } else {
      NSLog(@"[ComTappSoSdk] ERROR: TappEventEmitter unavailable, event dropped");
    }
  });
}

- (NSString *)mapEventAction:(double)eventAction {
  switch ((int)eventAction) {
    case 1: return @"tapp_add_payment_info";
    case 2: return @"tapp_add_to_cart";
    case 3: return @"tapp_add_to_wishlist";
    case 4: return @"tapp_complete_registration";
    case 5: return @"tapp_contact";
    case 6: return @"tapp_customize_product";
    case 7: return @"tapp_donate";
    case 8: return @"tapp_find_location";
    case 9: return @"tapp_initiate_checkout";
    case 10: return @"tapp_generate_lead";
    case 11: return @"tapp_purchase";
    case 12: return @"tapp_schedule";
    case 13: return @"tapp_search";
    case 14: return @"tapp_start_trial";
    case 15: return @"tapp_submit_application";
    case 16: return @"tapp_subscribe";
    case 17: return @"tapp_view_content";
    case 18: return @"tapp_click_button";
    case 19: return @"tapp_download_file";
    case 20: return @"tapp_join_group";
    case 21: return @"tapp_achieve_level";
    case 22: return @"tapp_create_group";
    case 23: return @"tapp_create_role";
    case 24: return @"tapp_link_click";
    case 25: return @"tapp_link_impression";
    case 26: return @"tapp_apply_for_loan";
    case 27: return @"tapp_loan_approval";
    case 28: return @"tapp_loan_disbursal";
    case 29: return @"tapp_login";
    case 30: return @"tapp_rate";
    case 31: return @"tapp_spend_credits";
    case 32: return @"tapp_unlock_achievement";
    case 33: return @"tapp_add_shipping_info";
    case 34: return @"tapp_earn_virtual_currency";
    case 35: return @"tapp_start_level";
    case 36: return @"tapp_complete_level";
    case 37: return @"tapp_post_score";
    case 38: return @"tapp_select_content";
    case 39: return @"tapp_begin_tutorial";
    case 40: return @"tapp_complete_tutorial";
    default: return nil;
  }
}

@end
