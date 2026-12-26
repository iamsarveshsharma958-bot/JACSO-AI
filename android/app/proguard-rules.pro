# Preserve JACSO AI JavaScript bridge methods in release R8 builds
-keepclassmembers class com.jacso.ai.JacsoJsBridge {
    @android.webkit.JavascriptInterface <methods>;
}

# Preserve WebView & AndroidX SplashScreen reflection entry points
-keepattributes *Annotation*
-keepattributes JavascriptInterface
