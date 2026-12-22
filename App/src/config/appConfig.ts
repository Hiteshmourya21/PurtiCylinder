import { NativeModules } from 'react-native';

// Backed by the AppConfigModule native module (android/app/src/main/java/
// com/cylinderkhata/app/AppConfigModule.kt), which just surfaces the current
// build flavor's BuildConfig fields — see android/app/build.gradle's
// productFlavors (uat/prod). One source of truth for environment config,
// set at build time, never a runtime toggle.
interface AppConfigNativeModule {
  webBaseUrl: string;
  environment: string;
  version: string;
}

const nativeConfig = NativeModules.AppConfig as
  | AppConfigNativeModule
  | undefined;

if (!nativeConfig) {
  throw new Error(
    'AppConfig native module not found — did MainApplication.kt register AppConfigPackage()?',
  );
}

export const WEB_BASE_URL = nativeConfig.webBaseUrl;
export const ENVIRONMENT = nativeConfig.environment;

// What this build can do for the page. The website is always the newest, but the
// app may be months old, so the page checks this list (appCan() in
// frontend/src/utils/nativeBridge.ts) before it shows a button.
// Added to the user agent, because the page can read that at once.
const FEATURES = ['files'];
export const APP_USER_AGENT = `CylinderKhataApp/${
  nativeConfig.version
} Features/${FEATURES.join('.')}`;
