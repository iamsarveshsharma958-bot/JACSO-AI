import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { parseStoredSettings, STORAGE_KEY_SETTINGS } from './utils/settingsStore';

try {
  const initialSettings = parseStoredSettings(window.localStorage.getItem(STORAGE_KEY_SETTINGS));
  document.documentElement.classList.toggle('dark', initialSettings.theme === 'dark');
} catch {
  document.documentElement.classList.add('dark');
}

// Register lightweight offline service worker only in secure contexts (HTTPS/localhost)
if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  window.isSecureContext &&
  window.location.hostname !== ''
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Non-fatal in constrained WebView environments
    });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
