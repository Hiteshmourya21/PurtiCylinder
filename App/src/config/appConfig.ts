import { NativeModules } from 'react-native';

// Backed by the AppConfigModule native module (android/app/src/main/java/
// com/cylinderkhata/app/AppConfigModule.kt), which just surfaces the current
// build flavor's BuildConfig fields — see android/app/build.gradle's
// productFlavors (uat/prod). One source of truth for environment config,
// set at build time, never a runtime toggle.
interface AppConfigNativeModule {
  webBaseUrl: string;
  environment: string;
}

const nativeConfig = NativeModules.AppConfig as AppConfigNativeModule | undefined;

if (!nativeConfig) {
  throw new Error(
    'AppConfig native module not found — did MainApplication.kt register AppConfigPackage()?',
  );
}

export const WEB_BASE_URL = nativeConfig.webBaseUrl;
export const ENVIRONMENT = nativeConfig.environment;
