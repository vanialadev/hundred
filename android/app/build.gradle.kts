plugins {
    id("com.android.application")
    kotlin("android")
    kotlin("plugin.compose")
    id("com.google.gms.google-services")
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
        // Padrão: o servidor publicado. Para testar no computador: -PapiUrl=http://localhost:3000 (com `adb reverse tcp:3000 tcp:3101`).
        val apiUrl = providers.gradleProperty("apiUrl").getOrElse("https://vaniala-hundred.onrender.com")
        buildConfigField("String", "API_URL", "\"$apiUrl\"")
        // Firebase: projeto vaniala-hundred (a chave da API web não é segredo).
        // Para usar o emulador local: -PfirebaseApiKey=demo-key -PfirebaseEmulator=http://localhost:9099 (com `adb reverse tcp:9099 tcp:9099`).
        val firebaseApiKey = providers.gradleProperty("firebaseApiKey").getOrElse("AIzaSyB4OScUfbqtZmM8TZENjj4qyThxaFqJFZk")
        val firebaseEmulator = providers.gradleProperty("firebaseEmulator").getOrElse("")
        buildConfigField("String", "FIREBASE_API_KEY", "\"$firebaseApiKey\"")
        buildConfigField("String", "FIREBASE_EMULATOR", "\"$firebaseEmulator\"")
        // Chave pública do RevenueCat para Android (começa com goog_). Vazia = compra desligada. Ex.: -PrevenuecatKey=goog_xxx ou em ~/.gradle/gradle.properties.
        val revenuecatKey = providers.gradleProperty("revenuecatKey").getOrElse("")
        buildConfigField("String", "REVENUECAT_KEY", "\"$revenuecatKey\"")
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
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("com.google.android.gms:play-services-ads:23.6.0")
    implementation("com.revenuecat.purchases:purchases:8.10.6")
    implementation(platform("com.google.firebase:firebase-bom:33.7.0"))
    implementation("com.google.firebase:firebase-messaging")
}
