/**
 * Lightweight helpers for safe Android WebView (com.jacso.ai) interoperability.
 * Every feature degrades gracefully in standard mobile/desktop browsers.
 */

export interface JacsoAndroidHost {
  openExternalUrl?: (url: string) => void;
  saveBase64File?: (fileName: string, mimeType: string, dataBase64: string) => void;
  isAndroidApp?: () => boolean;
}

declare global {
  interface Window {
    JacsoAndroid?: JacsoAndroidHost;
    __jacsoHandleBackPress?: () => boolean;
  }
}

export function isAndroidWebView(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.JacsoAndroid?.isAndroidApp?.()) return true;
  return /JACSO-AI-Android/i.test(navigator.userAgent);
}

export function openSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    if (typeof window !== 'undefined' && window.JacsoAndroid?.openExternalUrl) {
      window.JacsoAndroid.openExternalUrl(parsed.toString());
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Pure helper tested by unit tests to decide what the Android hardware/gesture
 * back button should do inside JACSO AI.
 */
export type BackAction = 'close-drawer' | 'go-chat' | 'allow-exit';

export function resolveAndroidBackAction(state: {
  mobileMenuOpen: boolean;
  activeView: string;
}): BackAction {
  if (state.mobileMenuOpen) return 'close-drawer';
  if (state.activeView !== 'chat') return 'go-chat';
  return 'allow-exit';
}
