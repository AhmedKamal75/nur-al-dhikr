package com.nuraldhikr.app.reading

import android.annotation.SuppressLint
import android.webkit.JavascriptInterface
import android.webkit.ServiceWorkerClient
import android.webkit.ServiceWorkerController
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import androidx.webkit.WebViewAssetLoader

/**
 * The reading surface: one WebView, permanently, loading the app's own bundle
 * from app assets.
 *
 * Three rules the C111 review set, and why each is here:
 *
 *  - The origin is `https://appassets.androidplatform.net/`, served by
 *    [WebViewAssetLoader]. ES modules do not load over `file://`, and `fetch`
 *    of a local file fails there too. Serving from a virtual https origin makes
 *    both work and keeps the bundle a plain web project.
 *  - There is no network. Every request outside the asset origin is refused,
 *    so the reading surface can never quietly become a second source of truth
 *    for Qur'an text.
 *  - There is no service worker. The web app registers one; inside a WebView a
 *    service worker would cache around the asset loader and reintroduce exactly
 *    the drift the hashed bundle exists to prevent.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun ReadingWebView(
    startPath: String = "reading/index.html",
    onPageReady: (String) -> Unit = {},
    modifier: Modifier = Modifier,
) {
    var readyText by remember { mutableStateOf<String?>(null) }

    AndroidView(
        modifier = modifier,
        factory = { context ->
            val assetLoader = WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context))
                .build()

            ServiceWorkerController.getInstance().setServiceWorkerClient(object : ServiceWorkerClient() {
                override fun shouldInterceptRequest(request: WebResourceRequest): WebResourceResponse? = null
            })

            WebView(context).apply {
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.allowFileAccess = false
                settings.allowContentAccess = false
                settings.blockNetworkLoads = true
                settings.cacheMode = android.webkit.WebSettings.LOAD_NO_CACHE

                webViewClient = object : WebViewClient() {
                    override fun shouldInterceptRequest(
                        view: WebView,
                        request: WebResourceRequest,
                    ): WebResourceResponse? = assetLoader.shouldInterceptRequest(request.url)

                    override fun shouldOverrideUrlLoading(
                        view: WebView,
                        request: WebResourceRequest,
                    ): Boolean = true // nothing navigates away from the bundle
                }

                addJavascriptInterface(object {
                    @JavascriptInterface
                    fun onReady(text: String) {
                        readyText = text
                        onPageReady(text)
                    }
                }, "AndroidReading")

                loadUrl("https://appassets.androidplatform.net/assets/$startPath")
            }
        },
    )
}
