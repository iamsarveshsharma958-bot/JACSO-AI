import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val keystorePropsFile = rootProject.file("keystore.properties")
val keystoreProps = Properties().apply {
    if (keystorePropsFile.exists()) {
        keystorePropsFile.inputStream().use { load(it) }
    }
}

val hasReleaseSigning =
    (keystoreProps.getProperty("storeFile") ?: System.getenv("JACSO_KEYSTORE_PATH")) != null &&
    (keystoreProps.getProperty("storePassword") ?: System.getenv("JACSO_KEYSTORE_PASSWORD")) != null &&
    (keystoreProps.getProperty("keyAlias") ?: System.getenv("JACSO_KEY_ALIAS")) != null &&
    (keystoreProps.getProperty("keyPassword") ?: System.getenv("JACSO_KEY_PASSWORD")) != null

android {
    namespace = "com.jacso.ai"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.jacso.ai"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        // Single place to update your deployed HTTPS JACSO AI URL
        buildConfigField(
            "String",
            "JACSO_APP_URL",
            "\"https://ais-pre-uff44y7mn3rhdhghhoskso-1032253038310.asia-east1.run.app\""
        )
        buildConfigField(
            "String",
            "JACSO_APP_HOST",
            "\"ais-pre-uff44y7mn3rhdhghhoskso-1032253038310.asia-east1.run.app\""
        )

        vectorDrawables {
            useSupportLibrary = true
        }
    }

    signingConfigs {
        if (hasReleaseSigning) {
            create("release") {
                val storePath = keystoreProps.getProperty("storeFile")
                    ?: System.getenv("JACSO_KEYSTORE_PATH")
                storeFile = rootProject.file(storePath)
                storePassword = keystoreProps.getProperty("storePassword")
                    ?: System.getenv("JACSO_KEYSTORE_PASSWORD")
                keyAlias = keystoreProps.getProperty("keyAlias")
                    ?: System.getenv("JACSO_KEY_ALIAS")
                keyPassword = keystoreProps.getProperty("keyPassword")
                    ?: System.getenv("JACSO_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            isDebuggable = true
            isMinifyEnabled = false
        }
        release {
            isDebuggable = false
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    buildFeatures {
        buildConfig = true
        viewBinding = false
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.core:core-splashscreen:1.0.1")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
}
