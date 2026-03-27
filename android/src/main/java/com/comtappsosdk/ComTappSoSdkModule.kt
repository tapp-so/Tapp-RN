package com.comtappsosdk

import android.os.Handler
import android.os.Looper
import android.util.Log
import com.example.tapp.Tapp
import com.example.tapp.models.Affiliate
import com.example.tapp.models.Environment
import com.example.tapp.services.affiliate.tapp.DeferredLinkDelegate
import com.example.tapp.services.network.RequestModels
import com.example.tapp.utils.Logger
import com.example.tapp.utils.TappConfiguration
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.ReadableType
import com.facebook.react.bridge.WritableMap
import com.facebook.react.common.LifecycleState
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.turbomodule.core.interfaces.TurboModule
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.concurrent.ConcurrentLinkedQueue

@ReactModule(name = ComTappSoSdkModule.NAME)
class ComTappSoSdkModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext), TurboModule, LifecycleEventListener {

  companion object {
    const val NAME = "ComTappSoSdk"
    private const val FLUSH_RETRY_INTERVAL_MS = 100L
  }

  private lateinit var tapp: Tapp
  private var listenerCount = 0
  private val eventQueue = ConcurrentLinkedQueue<Pair<String, WritableMap?>>()
  private val mainHandler = Handler(Looper.getMainLooper())
  private var isFlushRetryScheduled = false
  private var isHostResumed = false

  init {
    Logger.logInfo("[$NAME] IS_NEW_ARCHITECTURE_ENABLED: ${BuildConfig.IS_NEW_ARCHITECTURE_ENABLED}")
  }
  override fun getName(): String = NAME

  override fun initialize() {
    super.initialize()
    reactApplicationContext.addLifecycleEventListener(this)
    isHostResumed = reactApplicationContext.lifecycleState == LifecycleState.RESUMED
  }

  override fun invalidate() {
    reactApplicationContext.removeLifecycleEventListener(this)
    mainHandler.removeCallbacksAndMessages(null)
    eventQueue.clear()
    listenerCount = 0
    isFlushRetryScheduled = false
    isHostResumed = false
    super.invalidate()
  }

  override fun onHostResume() {
    isHostResumed = true
    if (listenerCount > 0) {
      flushEvents()
      scheduleFlushRetry()
    }
  }

  override fun onHostPause() {
    isHostResumed = false
  }

  override fun onHostDestroy() {
    isHostResumed = false
  }

  // Required by NativeEventEmitter
  @ReactMethod
  fun addListener(eventName: String) {
    listenerCount++
    flushEvents()
    // Schedule retry in case React is not active yet
    scheduleFlushRetry()
  }

  // Required by NativeEventEmitter
  @ReactMethod
  fun removeListeners(count: Double) {
    // RN passes JS numbers as Double in Turbo host functions.
    listenerCount -= count.toInt()
    if (listenerCount < 0) {
      listenerCount = 0
    }
  }

  /**
   * Check if React Native is active. Prefers hasActiveCatalystInstance(),
   * falls back to hasActiveReactInstance() for newer RN versions.
   */
  private fun isReactActive(): Boolean {
    return try {
      reactApplicationContext.hasActiveCatalystInstance()
    } catch (e: Exception) {
      try {
        // Fallback for newer React Native versions
        val method = reactApplicationContext.javaClass.getMethod("hasActiveReactInstance")
        method.invoke(reactApplicationContext) as Boolean
      } catch (e2: Exception) {
        false
      }
    }
  }

  /**
   * Schedule flush retries every 100ms while host is resumed and listeners exist.
   * This keeps buffered events reliable across cold starts and React activation delays.
   */
  private fun scheduleFlushRetry() {
    if (isFlushRetryScheduled) return
    if (eventQueue.isEmpty()) return

    isFlushRetryScheduled = true

    mainHandler.postDelayed(object : Runnable {
      override fun run() {
        if (eventQueue.isEmpty() || listenerCount == 0) {
          isFlushRetryScheduled = false
          return
        }

        if (!isHostResumed) {
          isFlushRetryScheduled = false
          return
        }

        flushEvents()

        // Continue retrying if queue still has items
        if (!eventQueue.isEmpty()) {
          mainHandler.postDelayed(this, FLUSH_RETRY_INTERVAL_MS)
        } else {
          isFlushRetryScheduled = false
        }
      }
    }, FLUSH_RETRY_INTERVAL_MS)
  }

  private fun emitOrBuffer(eventName: String, params: WritableMap?) {
    // If we have listeners and the React context is active, emit immediately
    if (listenerCount > 0 && isReactActive()) {
      mainHandler.post {
        // Drain older queued events first to preserve order and avoid stuck buffered state.
        while (listenerCount > 0 && isReactActive() && !eventQueue.isEmpty()) {
          val event = eventQueue.poll()
          if (event != null) {
            emitNow(event.first, event.second)
          }
        }
        emitNow(eventName, params)
      }
    } else {
      // Otherwise buffer
      try {
        eventQueue.add(Pair(eventName, params))
        // Cap buffer size at 10 to avoid memory leaks
        if (eventQueue.size > 10) {
          eventQueue.poll()
        }
        // Start retry scheduler if not already running
        if (listenerCount > 0) {
          scheduleFlushRetry()
        }
      } catch (e: Exception) {
        Log.e(NAME, "Error buffering event: ${e.message}")
      }
    }
  }

  private fun flushEvents() {
    if (!isReactActive() || listenerCount == 0) {
      return
    }

    mainHandler.post {
      while (listenerCount > 0 && isReactActive() && !eventQueue.isEmpty()) {
        val event = eventQueue.poll()
        if (event != null) {
          emitNow(event.first, event.second)
        }
      }
    }
  }

  private fun emitNow(eventName: String, params: WritableMap?) {
    try {
      if (isReactActive()) {
        reactApplicationContext
          .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit(eventName, params)
      } else {
        // Re-enqueue if React became inactive
        eventQueue.add(Pair(eventName, params))
        scheduleFlushRetry()
      }
    } catch (e: Exception) {
      Log.e(NAME, "Error emitting event $eventName: ${e.message}")
      // Re-enqueue on error
      eventQueue.add(Pair(eventName, params))
      scheduleFlushRetry()
    }
  }


  @ReactMethod
  fun start(authToken: String, env: String, tappToken: String) {
    if (!::tapp.isInitialized) {
      tapp = Tapp(reactApplicationContext)
      // Set the deferred link delegate to emit events to JS.
      tapp.deferredLinkDelegate = object : DeferredLinkDelegate {
        override fun didFailResolvingUrl(response: RequestModels.FailResolvingUrlResponse) {
          didFailResolvingURL(response)
        }

        override fun didReceiveDeferredLink(linkDataResponse: RequestModels.TappLinkDataResponse) {
          sendDeferredLinkEvent(linkDataResponse)
        }

      override fun testListener(test: String) {
          sendTestEvent(test)
          //Logger.logInfo("Test listener triggered with test: $test");
        }
      }
    }
    // Map environment string to Environment enum
    val environment = when (env.uppercase()) {
      "SANDBOX" -> Environment.SANDBOX
      "PRODUCTION" -> Environment.PRODUCTION
      else -> throw IllegalArgumentException("Invalid environment: $env")
    }
    // Map affiliate string to Affiliate enum
    val affiliateEnum = when ("TAPP_NATIVE") {
      "TAPP_NATIVE" -> Affiliate.TAPP_NATIVE
      else -> throw IllegalArgumentException("Invalid affiliate")
    }
    val config = TappConfiguration(authToken, environment, tappToken, affiliateEnum)
    tapp.start(config)
  }

  @ReactMethod
  fun url(influencer: String, adGroup: String?, creative: String?, data: ReadableMap?, promise: Promise?) {
    if (!::tapp.isInitialized) {
      tapp = Tapp(reactApplicationContext)
    }
    val dataMap = data?.toHashMap()?.mapValues { it.value.toString() } ?: emptyMap()
    CoroutineScope(Dispatchers.IO).launch {
      try {
        val result = tapp.url(influencer, adGroup, creative, dataMap)
        if (result.error) {
          promise?.resolve(result.message)
        } else {
          promise?.resolve(result.influencer_url)
        }
      } catch (e: Exception) {
        promise?.reject("URL_ERROR", e.message ?: "An unexpected error occurred")
      }
    }
  }

  @ReactMethod
  fun handleTappEvent(
    eventAction: Double,
    customValue: String?,
    metadata: ReadableMap?,
    promise: Promise
  ) {
    if (!::tapp.isInitialized) {
      tapp = Tapp(reactApplicationContext)
    }

    try {
      val action = when (eventAction.toInt()) {
        0 -> RequestModels.EventAction.custom(customValue ?: "custom_event_autogenerated")
        1 -> RequestModels.EventAction.tapp_add_payment_info
        2 -> RequestModels.EventAction.tapp_add_to_cart
        3 -> RequestModels.EventAction.tapp_add_to_wishlist
        4 -> RequestModels.EventAction.tapp_complete_registration
        5 -> RequestModels.EventAction.tapp_contact
        6 -> RequestModels.EventAction.tapp_customize_product
        7 -> RequestModels.EventAction.tapp_donate
        8 -> RequestModels.EventAction.tapp_find_location
        9 -> RequestModels.EventAction.tapp_initiate_checkout
        10 -> RequestModels.EventAction.tapp_generate_lead
        11 -> RequestModels.EventAction.tapp_purchase
        12 -> RequestModels.EventAction.tapp_schedule
        13 -> RequestModels.EventAction.tapp_search
        14 -> RequestModels.EventAction.tapp_start_trial
        15 -> RequestModels.EventAction.tapp_submit_application
        16 -> RequestModels.EventAction.tapp_subscribe
        17 -> RequestModels.EventAction.tapp_view_content
        18 -> RequestModels.EventAction.tapp_click_button
        19 -> RequestModels.EventAction.tapp_download_file
        20 -> RequestModels.EventAction.tapp_join_group
        21 -> RequestModels.EventAction.tapp_achieve_level
        22 -> RequestModels.EventAction.tapp_create_group
        23 -> RequestModels.EventAction.tapp_create_role
        24 -> RequestModels.EventAction.tapp_link_click
        25 -> RequestModels.EventAction.tapp_link_impression
        26 -> RequestModels.EventAction.tapp_apply_for_loan
        27 -> RequestModels.EventAction.tapp_loan_approval
        28 -> RequestModels.EventAction.tapp_loan_disbursal
        29 -> RequestModels.EventAction.tapp_login
        30 -> RequestModels.EventAction.tapp_rate
        31 -> RequestModels.EventAction.tapp_spend_credits
        32 -> RequestModels.EventAction.tapp_unlock_achievement
        33 -> RequestModels.EventAction.tapp_add_shipping_info
        34 -> RequestModels.EventAction.tapp_earn_virtual_currency
        35 -> RequestModels.EventAction.tapp_start_level
        36 -> RequestModels.EventAction.tapp_complete_level
        37 -> RequestModels.EventAction.tapp_post_score
        38 -> RequestModels.EventAction.tapp_select_content
        39 -> RequestModels.EventAction.tapp_begin_tutorial
        40 -> RequestModels.EventAction.tapp_complete_tutorial
        else -> null
      }

      if (action == null) {
        promise.reject("INVALID_ACTION", "Invalid or unsupported event action: $eventAction")
        return
      }

      val metaMap: Map<String, Any>? = metadata?.toSafeMetadataMap { msg ->
        Log.w("TappRN", msg)
      }

      val tappEvent = RequestModels.TappEvent(
        eventName = action,
        metadata = metaMap
      )

      tapp.handleTappEvent(tappEvent)
      promise.resolve("Tapp event handled successfully: $eventAction")

    } catch (e: Exception) {
      promise.reject("HANDLE_EVENT_ERROR", e.message ?: "An unexpected error occurred", e)
    }
  }

  private fun ReadableMap.toSafeMetadataMap(
    onDrop: (String) -> Unit
  ): Map<String, Any> {
    val out = LinkedHashMap<String, Any>()
    val iterator = keySetIterator()

    while (iterator.hasNextKey()) {
      val key = iterator.nextKey()
      when (getType(key)) {
        ReadableType.String -> out[key] = getString(key).orEmpty()
        ReadableType.Boolean -> out[key] = getBoolean(key)
        ReadableType.Number -> {
          // RN exposes numbers as Double; keep as Double (still a Number)
          val n = getDouble(key)
          // JSON safety: reject NaN/Infinity
          if (n.isFinite()) out[key] = n
          else onDrop("Dropping metadata '$key' because value is not finite: $n")
        }
        ReadableType.Null -> {
          // Skip nulls (or decide to keep nulls if your serializer supports it)
          onDrop("Dropping metadata '$key' because value is null")
        }
        ReadableType.Map, ReadableType.Array -> {
          // Not allowed by your native contract
          onDrop("Dropping metadata '$key' because nested ${getType(key)} is not supported")
        }
      }
    }

    return out
  }


  @ReactMethod
  fun fetchLinkData(deepLink: String?, promise: Promise?) {
    if (!::tapp.isInitialized) {
      tapp = Tapp(reactApplicationContext)
    }
    CoroutineScope(Dispatchers.IO).launch {
      try {
        val response = tapp.fetchLinkData(deepLink ?: "")
        if (response != null) {
          val map: WritableMap = Arguments.createMap().apply {
            putBoolean("error", response.error)
            putString("message", response.message)
            putString("tappUrl", response.tappUrl)
            putString("attrTappUrl", response.attrTappUrl)
            putString("influencer", response.influencer)
            putBoolean("isFirstSession", response.isFirstSession ?: false)
            putString("deepLink", response.deepLink)
            val dataMap: WritableMap = Arguments.createMap()
            response.data?.forEach { (key, value) ->
              dataMap.putString(key, value)
            }
            putMap("data", dataMap)
          }
          withContext(Dispatchers.Main) {
            promise?.resolve(map)
          }
        } else {
          withContext(Dispatchers.Main) {
            promise?.resolve(
              createLinkDataErrorMap(
                message = "No link data response",
                deepLink = deepLink
              )
            )
          }
        }
      } catch (e: Exception) {
        withContext(Dispatchers.Main) {
          promise?.resolve(
            createLinkDataErrorMap(
              message = e.message ?: "An unexpected error occurred",
              deepLink = deepLink
            )
          )
        }
      }
    }
  }

  @ReactMethod
  fun shouldProcess(deepLink: String?, promise: Promise?) {
    if (!::tapp.isInitialized) {
      tapp = Tapp(reactApplicationContext)
    }
    try {
      val process = tapp.shouldProcess(deepLink)
      Logger.logInfo("shouldProcess run for deepLink: $deepLink with process $process")
      promise?.resolve(process)
    } catch (e: Exception) {
      Logger.logError("SHOULD_PROCESS_ERROR ${e.message ?: "An unexpected error occurred"}")
      promise?.resolve(false)
    }
  }

  @ReactMethod
  fun fetchOriginLinkData(promise: Promise?) {
    if (!::tapp.isInitialized) {
      tapp = Tapp(reactApplicationContext)
    }
    CoroutineScope(Dispatchers.IO).launch {
      try {
        val response = tapp.fetchOriginalLinkData()
        if (response != null) {
          val resultMap = convertResponseToMap(response)
          withContext(Dispatchers.Main) {
            promise?.resolve(resultMap)
          }
        } else {
          withContext(Dispatchers.Main) {
            promise?.resolve(createLinkDataErrorMap(message = "No link data returned"))
          }
        }
      } catch (e: Exception) {
        withContext(Dispatchers.Main) {
          promise?.resolve(
            createLinkDataErrorMap(message = e.message ?: "An unexpected error occurred")
          )
        }
      }
    }
  }

  @ReactMethod
  fun simulateTestEvent() {
     tapp.simulateTestEvent()
  }

  // DEBUG-only: Simulate a deferred link event for listener verification
  @ReactMethod
  fun simulateDeferredLink(payload: ReadableMap?) {
    if (!BuildConfig.DEBUG) {
      Log.w(NAME, "simulateDeferredLink is only available in DEBUG builds")
      return
    }

    val safePayload = payload
    val tappUrl = safePayload?.getString("tappUrl") ?: "tapp://simulated"
    val attrTappUrl = safePayload?.getString("attrTappUrl") ?: "tapp://simulated/attributed"
    val influencer = safePayload?.getString("influencer") ?: "test_influencer"
    val isFirstSession = if (
      safePayload?.hasKey("isFirstSession") == true && !safePayload.isNull("isFirstSession")
    ) {
      safePayload.getBoolean("isFirstSession")
    } else {
      true
    }

    val dataMap = Arguments.createMap()
    if (safePayload?.hasKey("data") == true && !safePayload.isNull("data")) {
      val rawData = safePayload.getMap("data")
      if (rawData != null) {
        val iterator = rawData.keySetIterator()
        while (iterator.hasNextKey()) {
          val key = iterator.nextKey()
          when (rawData.getType(key)) {
            ReadableType.String -> dataMap.putString(key, rawData.getString(key))
            ReadableType.Number -> dataMap.putString(key, rawData.getDouble(key).toString())
            ReadableType.Boolean -> dataMap.putString(key, rawData.getBoolean(key).toString())
            ReadableType.Null -> dataMap.putString(key, null)
            ReadableType.Map, ReadableType.Array -> {
              Log.w(NAME, "simulateDeferredLink dropped nested data key: $key")
            }
          }
        }
      }
    }

    val result: WritableMap = Arguments.createMap().apply {
      putBoolean("error", false)
      putString("message", null)
      putString("tappUrl", tappUrl)
      putString("attrTappUrl", attrTappUrl)
      putString("influencer", influencer)
      putBoolean("isFirstSession", isFirstSession)
      putString("deepLink", tappUrl)
      putMap("data", dataMap)
    }
    emitOrBuffer("onDeferredLinkReceived", result)
  }

  // DEBUG-only: Simulate a fail resolving URL event for listener verification
  @ReactMethod
  fun simulateFailResolving(url: String?, errorMessage: String?) {
    if (!BuildConfig.DEBUG) {
      Log.w(NAME, "simulateFailResolving is only available in DEBUG builds")
      return
    }

    val result: WritableMap = Arguments.createMap().apply {
      putString("url", url ?: "tapp://unknown")
      putString("error", errorMessage ?: "Simulated error for testing")
    }
    emitOrBuffer("onDidFailResolvingURL", result)
  }

  private fun didFailResolvingURL(response: RequestModels.FailResolvingUrlResponse) {
    val map: WritableMap = Arguments.createMap().apply {
      putString("url", response.url)
      putString("error", response.error.ifEmpty { "" })
    }
    emitOrBuffer("onDidFailResolvingURL", map)
  }



  // --- helper methods for emitting deferred link events ---
  private fun sendDeferredLinkEvent(response: RequestModels.TappLinkDataResponse) {
    val map: WritableMap = Arguments.createMap().apply {
      putBoolean("error", response.error)
      putString("message", response.message)
      putString("tappUrl", response.tappUrl)
      putString("attrTappUrl", response.attrTappUrl)
      putString("influencer", response.influencer)
      putBoolean("isFirstSession", response.isFirstSession ?: false)
      putString("deepLink", response.deepLink ?: "")
      val dataMap: WritableMap = Arguments.createMap()
      response.data?.forEach { (key, value) ->
        dataMap.putString(key, value)
      }
      putMap("data", dataMap)
    }
    emitOrBuffer("onDeferredLinkReceived", map)
  }

  private fun sendTestEvent(test: String) {
    val map: WritableMap = Arguments.createMap().apply {
      putString("test", test)
    }
    emitOrBuffer("onTestListener", map)
  }

  private fun convertResponseToMap(response: RequestModels.TappLinkDataResponse): WritableMap {
    val map = Arguments.createMap()
    map.putBoolean("error", response.error)
    map.putString("message", response.message)
    map.putString("tappUrl", response.tappUrl)
    map.putString("attrTappUrl", response.attrTappUrl)
    map.putString("influencer", response.influencer)
    map.putBoolean("isFirstSession", response.isFirstSession ?: false)
    val dataMap = Arguments.createMap()
    response.data?.forEach { (key, value) ->
      dataMap.putString(key, value)
    }
    map.putMap("data", dataMap)
    return map
  }

  private fun createLinkDataErrorMap(message: String, deepLink: String? = null): WritableMap {
    val map = Arguments.createMap()
    map.putBoolean("error", true)
    map.putString("message", message)
    map.putString("tappUrl", null)
    map.putString("attrTappUrl", null)
    map.putString("influencer", null)
    map.putBoolean("isFirstSession", false)
    if (deepLink != null) {
      map.putString("deepLink", deepLink)
    }
    map.putMap("data", Arguments.createMap())
    return map
  }
}
