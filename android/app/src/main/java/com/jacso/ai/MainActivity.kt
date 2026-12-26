package com.jacso.ai

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.View
import android.view.animation.AccelerateDecelerateInterpolator
import android.webkit.CookieManager
import android.webkit.DownloadListener
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import java.io.File
import java.io.FileOutputStream

/**
 * Minimal, strictly validated JavaScript bridge exposed ONLY to the trusted JACSO AI HTTPS origin.
 */
class JacsoJsBridge(private val activity: MainActivity) {
    @JavascriptInterface
    fun isAndroidApp(): Boolean = true

    @JavascriptInterface
    fun openExternalUrl(url: String) {
        activity.runOnUiThread { activity.openSafeExternalLink(url) }
    }

    @JavascriptInterface
    fun saveBase64File(fileName: String, mimeType: String, dataBase64: String) {
        activity.runOnUiThread {
            activity.saveBase64Download(fileName, mimeType, dataBase64)
        }
    }
}

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var progressBar: ProgressBar
    private lateinit var offlineOverlay: LinearLayout
    private lateinit var splashOverlay: LinearLayout
    private lateinit var splashLogo: ImageView
    private lateinit var retryButton: Button
    private lateinit var rootContainer: FrameLayout

    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingCameraUri: Uri? = null
    private var pendingPermissionRequest: PermissionRequest? = null
    private var pendingWebResources: List<String> = emptyList()

    private var splashDismissed = false
    private var lastBackPressMs = 0L
    private var lastFailedLoad = false

    private val connectivityManager by lazy {
        getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    }

    private val networkCallback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
            runOnUiThread {
                if (lastFailedLoad && offlineOverlay.visibility == View.VISIBLE) {
                    reloadApp()
                }
            }
        }

        override fun onLost(network: Network) {
            runOnUiThread {
                if (!isOnline()) {
                    showOfflineOverlay()
                }
            }
        }
    }

    private val runtimePermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        val req = pendingPermissionRequest ?: return@registerForActivityResult
        val grantedResources = mutableListOf<String>()

        if (pendingWebResources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) &&
            results[Manifest.permission.RECORD_AUDIO] == true
        ) {
            grantedResources.add(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
        }
        if (pendingWebResources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) &&
            results[Manifest.permission.CAMERA] == true
        ) {
            grantedResources.add(PermissionRequest.RESOURCE_VIDEO_CAPTURE)
        }

        if (grantedResources.isNotEmpty()) {
            req.grant(grantedResources.toTypedArray())
        } else {
            req.deny()
            Toast.makeText(this, R.string.mic_permission_needed, Toast.LENGTH_SHORT).show()
        }
        pendingPermissionRequest = null
        pendingWebResources = emptyList()
    }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = filePathCallback ?: return@registerForActivityResult
        var results: Array<Uri>? = null

        if (result.resultCode == Activity.RESULT_OK) {
            val data = result.data
            if (data == null || (data.data == null && data.clipData == null)) {
                pendingCameraUri?.let { results = arrayOf(it) }
            } else {
                val clip = data.clipData
                if (clip != null && clip.itemCount > 0) {
                    results = Array(clip.itemCount) { i -> clip.getItemAt(i).uri }
                } else {
                    data.data?.let { results = arrayOf(it) }
                }
            }
        }

        callback.onReceiveValue(results)
        filePathCallback = null
        pendingCameraUri = null
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        setContentView(R.layout.activity_main)

        rootContainer = findViewById(R.id.rootContainer)
        webView = findViewById(R.id.jacsoWebView)
        progressBar = findViewById(R.id.loadingProgressBar)
        offlineOverlay = findViewById(R.id.offlineOverlay)
        splashOverlay = findViewById(R.id.splashOverlay)
        splashLogo = findViewById(R.id.splashLogo)
        retryButton = findViewById(R.id.retryButton)

        applySystemBarAndKeyboardInsets()
        animateSplashEntrance()
        configureWebView()
        setupBackNavigation()

        retryButton.setOnClickListener { reloadApp() }

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
            dismissSplashOverlay()
        } else if (isOnline()) {
            webView.loadUrl(BuildConfig.JACSO_APP_URL)
        } else {
            dismissSplashOverlay()
            showOfflineOverlay()
        }
    }

    private fun applySystemBarAndKeyboardInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, windowInsets ->
            val bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars())
            val ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime())
            val bottomPadding = maxOf(bars.bottom, ime.bottom)
            view.setPadding(bars.left, bars.top, bars.right, bottomPadding)
            WindowInsetsCompat.CONSUMED
        }
    }

    private fun animateSplashEntrance() {
        splashLogo.scaleX = 0.85f
        splashLogo.scaleY = 0.85f
        splashLogo.alpha = 0.6f
        splashLogo.animate()
            .scaleX(1f)
            .scaleY(1f)
            .alpha(1f)
            .setDuration(420L)
            .setInterpolator(AccelerateDecelerateInterpolator())
            .start()
    }

    private fun dismissSplashOverlay() {
        if (splashDismissed) return
        splashDismissed = true
        splashOverlay.animate()
            .alpha(0f)
            .setDuration(260L)
            .withEndAction { splashOverlay.visibility = View.GONE }
            .start()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, false)

        with(webView.settings) {
            javaScriptEnabled = true // Required for JACSO AI React interface & streaming
            domStorageEnabled = true // Preserves localStorage chat history, memory, and settings
            databaseEnabled = true
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            mediaPlaybackRequiresUserGesture = false

            // Security hardening
            allowFileAccess = false
            allowContentAccess = true // Required for gallery/PDF file uploads
            @Suppress("DEPRECATION")
            allowFileAccessFromFileURLs = false
            @Suppress("DEPRECATION")
            allowUniversalAccessFromFileURLs = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                safeBrowsingEnabled = true
            }

            cacheMode = if (isOnline()) WebSettings.LOAD_DEFAULT else WebSettings.LOAD_CACHE_ELSE_NETWORK
            userAgentString = "$userAgentString JACSO-AI-Android/1.0.0"
        }

        // Only enable remote WebView debugging in debug builds
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)

        webView.addJavascriptInterface(JacsoJsBridge(this), "JacsoAndroid")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return true
                val scheme = uri.scheme?.lowercase() ?: return true

                // Block unsafe schemes outright
                if (scheme != "https" && scheme != "http") {
                    return true
                }

                // Keep trusted JACSO AI host inside the app WebView
                if (scheme == "https" && uri.host.equals(BuildConfig.JACSO_APP_HOST, ignoreCase = true)) {
                    return false
                }

                // Route external links safely to system browser
                openSafeExternalLink(uri.toString())
                return true
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                lastFailedLoad = false
                offlineOverlay.visibility = View.GONE
                progressBar.visibility = View.VISIBLE
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                progressBar.visibility = View.GONE
                cookieManager.flush()
                dismissSplashOverlay()
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    lastFailedLoad = true
                    dismissSplashOverlay()
                    showOfflineOverlay()
                }
            }

            override fun onReceivedHttpError(
                view: WebView?,
                request: WebResourceRequest?,
                errorResponse: WebResourceResponse?
            ) {
                if (request?.isForMainFrame == true && (errorResponse?.statusCode ?: 0) >= 500) {
                    lastFailedLoad = true
                    dismissSplashOverlay()
                    showOfflineOverlay()
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                progressBar.progress = newProgress
                progressBar.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
            }

            override fun onPermissionRequest(request: PermissionRequest?) {
                val req = request ?: return
                val originHost = req.origin?.host
                if (!originHost.equals(BuildConfig.JACSO_APP_HOST, ignoreCase = true)) {
                    req.deny()
                    return
                }

                val requestedAndroidPerms = mutableListOf<String>()
                val supportedResources = mutableListOf<String>()

                for (resource in req.resources) {
                    when (resource) {
                        PermissionRequest.RESOURCE_AUDIO_CAPTURE -> {
                            supportedResources.add(resource)
                            if (ContextCompat.checkSelfPermission(
                                    this@MainActivity,
                                    Manifest.permission.RECORD_AUDIO
                                ) != PackageManager.PERMISSION_GRANTED
                            ) {
                                requestedAndroidPerms.add(Manifest.permission.RECORD_AUDIO)
                            }
                        }
                        PermissionRequest.RESOURCE_VIDEO_CAPTURE -> {
                            supportedResources.add(resource)
                            if (ContextCompat.checkSelfPermission(
                                    this@MainActivity,
                                    Manifest.permission.CAMERA
                                ) != PackageManager.PERMISSION_GRANTED
                            ) {
                                requestedAndroidPerms.add(Manifest.permission.CAMERA)
                            }
                        }
                    }
                }

                if (supportedResources.isEmpty()) {
                    req.deny()
                    return
                }

                if (requestedAndroidPerms.isEmpty()) {
                    req.grant(supportedResources.toTypedArray())
                } else {
                    pendingPermissionRequest = req
                    pendingWebResources = supportedResources
                    runtimePermissionLauncher.launch(requestedAndroidPerms.toTypedArray())
                }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                filePathCallback?.onReceiveValue(null)
                filePathCallback = callback

                val contentIntent = fileChooserParams?.createIntent()
                    ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                    }

                val cameraIntents = mutableListOf<Intent>()
                if (ContextCompat.checkSelfPermission(
                        this@MainActivity,
                        Manifest.permission.CAMERA
                    ) == PackageManager.PERMISSION_GRANTED
                ) {
                    createCameraCaptureIntent()?.let { cameraIntents.add(it) }
                }

                val chooser = Intent.createChooser(contentIntent, getString(R.string.choose_source))
                if (cameraIntents.isNotEmpty()) {
                    chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, cameraIntents.toTypedArray())
                }

                return try {
                    fileChooserLauncher.launch(chooser)
                    true
                } catch (_: ActivityNotFoundException) {
                    filePathCallback = null
                    false
                }
            }
        }

        webView.setDownloadListener(DownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
            if (url.startsWith("https://")) {
                enqueueSystemDownload(url, userAgent, contentDisposition, mimeType)
            } else {
                Toast.makeText(this, R.string.download_failed, Toast.LENGTH_SHORT).show()
            }
        })
    }

    private fun createCameraCaptureIntent(): Intent? {
        return try {
            val captureDir = File(cacheDir, "camera").apply { mkdirs() }
            val imageFile = File.createTempFile("jacso_capture_", ".jpg", captureDir)
            val uri = FileProvider.getUriForFile(
                this,
                "${BuildConfig.APPLICATION_ID}.fileprovider",
                imageFile
            )
            pendingCameraUri = uri
            Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, uri)
                addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun enqueueSystemDownload(
        url: String,
        userAgent: String,
        contentDisposition: String,
        mimeType: String
    ) {
        try {
            val fileName = URLUtil.guessFileName(url, contentDisposition, mimeType)
            val request = DownloadManager.Request(Uri.parse(url)).apply {
                setMimeType(mimeType)
                addRequestHeader("User-Agent", userAgent)
                addRequestHeader("cookie", CookieManager.getInstance().getCookie(url))
                setTitle(fileName)
                setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
            }
            val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            dm.enqueue(request)
            Toast.makeText(this, R.string.download_started, Toast.LENGTH_SHORT).show()
        } catch (_: Exception) {
            Toast.makeText(this, R.string.download_failed, Toast.LENGTH_SHORT).show()
        }
    }

    fun saveBase64Download(fileName: String, mimeType: String, dataBase64: String) {
        try {
            val safeName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_").take(64)
                .ifBlank { "jacso-export.txt" }
            val bytes = Base64.decode(dataBase64, Base64.DEFAULT)

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                    put(MediaStore.Downloads.MIME_TYPE, mimeType.ifBlank { "application/octet-stream" })
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                }
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                if (uri != null) {
                    contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                }
            } else {
                val downloads = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                val outFile = File(downloads, safeName)
                FileOutputStream(outFile).use { it.write(bytes) }
            }
            Toast.makeText(this, R.string.download_saved, Toast.LENGTH_SHORT).show()
        } catch (_: Exception) {
            Toast.makeText(this, R.string.download_failed, Toast.LENGTH_SHORT).show()
        }
    }

    fun openSafeExternalLink(rawUrl: String) {
        try {
            val uri = Uri.parse(rawUrl)
            val scheme = uri.scheme?.lowercase()
            if (scheme != "https" && scheme != "http") return
            val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                addCategory(Intent.CATEGORY_BROWSABLE)
            }
            startActivity(intent)
        } catch (_: Exception) {
            Toast.makeText(this, R.string.download_failed, Toast.LENGTH_SHORT).show()
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){ return window.__jacsoHandleBackPress ? window.__jacsoHandleBackPress() : false; })();"
                ) { result ->
                    if (result == "true") return@evaluateJavascript
                    if (webView.canGoBack()) {
                        webView.goBack()
                        return@evaluateJavascript
                    }
                    val now = System.currentTimeMillis()
                    if (now - lastBackPressMs < 2000L) {
                        finish()
                    } else {
                        lastBackPressMs = now
                        Toast.makeText(this@MainActivity, R.string.exit_confirm, Toast.LENGTH_SHORT).show()
                    }
                }
            }
        })
    }

    private fun reloadApp() {
        if (!isOnline()) {
            showOfflineOverlay()
            return
        }
        offlineOverlay.visibility = View.GONE
        lastFailedLoad = false
        webView.settings.cacheMode = WebSettings.LOAD_DEFAULT
        webView.loadUrl(BuildConfig.JACSO_APP_URL)
    }

    private fun showOfflineOverlay() {
        offlineOverlay.visibility = View.VISIBLE
        progressBar.visibility = View.GONE
    }

    private fun isOnline(): Boolean {
        val network = connectivityManager.activeNetwork ?: return false
        val caps = connectivityManager.getNetworkCapabilities(network) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
    }

    override fun onStart() {
        super.onStart()
        try {
            connectivityManager.registerDefaultNetworkCallback(networkCallback)
        } catch (_: Exception) {
            // Safe guard on OEM ROMs
        }
    }

    override fun onStop() {
        super.onStop()
        try {
            connectivityManager.unregisterNetworkCallback(networkCallback)
        } catch (_: Exception) {
            // Ignore if already unregistered
        }
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
        webView.onPause()
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        webView.stopLoading()
        webView.removeJavascriptInterface("JacsoAndroid")
        webView.destroy()
        super.onDestroy()
    }
}
