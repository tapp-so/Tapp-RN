export type InitConfig = {
  authToken: string;
  env: EnvironmentType;
  tappToken: string;
  //affiliate: AffiliateType;
};

export type EnvironmentType = 'PRODUCTION' | 'SANDBOX';

export type AffiliateType = 'ADJUST' | 'APPFLYER' | 'TAPP' | 'TAPP_NATIVE';

export enum EventAction {
  TAPP_ADD_PAYMENT_INFO = 1,
  TAPP_ADD_TO_CART = 2,
  TAPP_ADD_TO_WISHLIST = 3,
  TAPP_COMPLETE_REGISTRATION = 4,
  TAPP_CONTACT = 5,
  TAPP_CUSTOMIZE_PRODUCT = 6,
  TAPP_DONATE = 7,
  TAPP_FIND_LOCATION = 8,
  TAPP_INITIATE_CHECKOUT = 9,
  TAPP_GENERATE_LEAD = 10,
  TAPP_PURCHASE = 11,
  TAPP_SCHEDULE = 12,
  TAPP_SEARCH = 13,
  TAPP_START_TRIAL = 14,
  TAPP_SUBMIT_APPLICATION = 15,
  TAPP_SUBSCRIBE = 16,
  TAPP_VIEW_CONTENT = 17,
  TAPP_CLICK_BUTTON = 18,
  TAPP_DOWNLOAD_FILE = 19,
  TAPP_JOIN_GROUP = 20,
  TAPP_ACHIEVE_LEVEL = 21,
  TAPP_CREATE_GROUP = 22,
  TAPP_CREATE_ROLE = 23,
  TAPP_LINK_CLICK = 24,
  TAPP_LINK_IMPRESSION = 25,
  TAPP_APPLY_FOR_LOAN = 26,
  TAPP_LOAN_APPROVAL = 27,
  TAPP_LOAN_DISBURSAL = 28,
  TAPP_LOGIN = 29,
  TAPP_RATE = 30,
  TAPP_SPEND_CREDITS = 31,
  TAPP_UNLOCK_ACHIEVEMENT = 32,
  TAPP_ADD_SHIPPING_INFO = 33,
  TAPP_EARN_VIRTUAL_CURRENCY = 34,
  TAPP_START_LEVEL = 35,
  TAPP_COMPLETE_LEVEL = 36,
  TAPP_POST_SCORE = 37,
  TAPP_SELECT_CONTENT = 38,
  TAPP_BEGIN_TUTORIAL = 39,
  TAPP_COMPLETE_TUTORIAL = 40,
  CUSTOM = 0, // Special case for custom events
}

export type TappMetadataValue = string | boolean | number;
export type TappMetadata = Record<string, TappMetadataValue>;

export type TappEventType = {
  eventAction: EventAction; // Enum for event actions
  customValue?: string; // Optional custom value for custom events
  metadata?: TappMetadata; // Optional event metadata (flat primitives only)
};

export type AdjustTrackAdRevenueType = {
  source: string;
  revenue: number;
  currency: string;
};

export type AdjustPurchaseVerificationResult = {
  success: boolean;
  message: string;
};
export type TappLinkDataResponse = {
  error: boolean;
  message?: string;
  tappUrl?: string;
  attrTappUrl?: string;
  influencer?: string;
  data?: { [key: string]: string };
  isFirstSession?: boolean;
  deepLink?: string;
};

export type AdjustAttributionType = {
  adid: string; // Not provided on Android, so will be an empty string.
  trackerToken: string;
  trackerName: string;
  network: string;
  campaign: string;
  adgroup: string;
  creative: string;
  clickLabel: string;
  costType: string;
  costAmount: number;
  costCurrency: string;
  fbInstallReferrer: string; // Specific to Android.
  costInUsd: number; // Not provided on Android, defaults to 0.0.
  callbackParams: { [key: string]: string }; // Not available on Android, returned as an empty object.
  partnerParams: { [key: string]: string }; // Not available on Android, returned as an empty object.
};

export interface VerifyResult {
  verificationStatus: string;
  code: number;
  message: string;
}

export interface AppStoreSubscription {
  price: number;
  currency: string;
  transactionId: string;
  transactionDate?: number; // Timestamp
  salesRegion?: string;
  callbackParameters?: { [key: string]: string };
  partnerParameters?: { [key: string]: string };
}

export interface PlayStoreSubscription {
  price: number;
  currency: string;
  sku: string;
  orderId: string;
  signature: string;
  purchaseToken: string;
  purchaseTime?: number;
}

export type UpdateSkanConversionValueType = {
  value: number;
  coarseValue?: string;
  lockWindow?: number;
};

export type VerifyPlayStorePurchaseType = {
  transactionId: string;
  productId: string;
};

export type VerifyPlayStorePurchaseCompletionType = (result: {
  verificationStatus: string;
  code: number;
  message: string;
}) => void;
export interface DeferredLinkDelegate {
  didReceiveDeferredLink(linkDataResponse: TappLinkDataResponse): void;
  testListener(test: string): void;
}
