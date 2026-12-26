import groovy.json.JsonSlurper

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// The web app is the single source of truth for the version. The Android app
// never keeps its own copy: versionName is package.json's version, and
// versionCode is derived from it so it can only move forward when the web
// release moves. (C111 section 2.5 / refusal 7.)
val packageJsonFile = rootProject.file("../package.json")
val webVersion: String = (JsonSlurper().parse(packageJsonFile) as Map<*, *>)["version"] as String
val versionParts = webVersion.split(".").map { it.toInt() }

// THE STILLS CARRY THE COMMIT THEY WERE BUILT FROM, in their filenames. A
// photograph that does not say which build it is a photograph of invites exactly
// the mistake that cost a review round: a still from before a fix judged as the
// state after it. CI passes GITHUB_SHA; a local build asks git; neither is
// guessed, and a tree without git says "local" rather than pretending.
val gitSha: String = (System.getenv("GITHUB_SHA") ?: runCatching {
    providers.exec { commandLine("git", "rev-parse", "--short=7", "HEAD") }
        .standardOutput.asText.get().trim()
}.getOrNull())?.take(7)?.takeIf { it.isNotBlank() } ?: "local"

android {
    namespace = "com.nuraldhikr.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.nuraldhikr.app"
        minSdk = 26
        targetSdk = 34
        versionName = webVersion
        versionCode = versionParts[0] * 1_000_000 + versionParts[1] * 1_000 + versionParts[2]
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        buildConfigField("String", "GIT_SHA", "\"$gitSha\"")
        resourceConfigurations += listOf("ar", "en")
    }

    buildTypes {
        debug {
            // Debug builds stay installable side by side with a future release
            // build without fighting over the same package name.
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    testOptions {
        unitTests.isIncludeAndroidResources = true
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources.excludes += setOf("/META-INF/{AL2.0,LGPL2.1}")
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.09.00")
    implementation(composeBom)
    androidTestImplementation(composeBom)

    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-compose:1.9.2")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.6")
    implementation("androidx.webkit:webkit:1.11.0")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui-tooling-preview")
    debugImplementation("androidx.compose.ui:ui-tooling")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.12.2")
    testImplementation("androidx.test.ext:junit:1.2.1")
    testImplementation("androidx.compose.ui:ui-test-junit4")
    testImplementation("androidx.compose.ui:ui-test-manifest")
    testImplementation("org.json:json:20240303")

    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    androidTestImplementation("androidx.compose.ui:ui-test-junit4")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
}
