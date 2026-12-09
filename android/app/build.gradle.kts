plugins {
    id("com.android.application")
    kotlin("android")
    kotlin("plugin.compose")
}

kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }

android {
    namespace = "app.vaniala.hundred.android"
    compileSdk = 35
    defaultConfig {
        applicationId = "app.vaniala.hundred"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1"
        // Enquanto o backend não está no ar: o do computador, alcançado com `adb reverse tcp:3000 tcp:3000`.
        val apiUrl = providers.gradleProperty("apiUrl").getOrElse("http://localhost:3000")
        buildConfigField("String", "API_URL", "\"$apiUrl\"")
        // Firebase. Sem configurar nada, usa o emulador local (`adb reverse tcp:9099 tcp:9099`).
        // Com o projeto real: passar firebaseApiKey e firebaseEmulator="" (ou trocar os padrões aqui).
        val firebaseApiKey = providers.gradleProperty("firebaseApiKey").getOrElse("demo-key")
        val firebaseEmulator = providers.gradleProperty("firebaseEmulator").getOrElse("http://localhost:9099")
        buildConfigField("String", "FIREBASE_API_KEY", "\"$firebaseApiKey\"")
        buildConfigField("String", "FIREBASE_EMULATOR", "\"$firebaseEmulator\"")
    }
    buildFeatures { compose = true; buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(project(":shared:feature-auth"))
    implementation(project(":shared:feature-today"))
    implementation(platform("androidx.compose:compose-bom:2024.12.01"))
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-core")
    implementation("androidx.activity:activity-compose:1.9.3")
}
