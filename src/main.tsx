import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

declare global {
  interface Window {
    __hymkooraSwOfflineReady?: boolean;
  }
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/service-worker.js', { scope: '/' })
      .then((registration) => {
        if (registration.active) {
          window.__hymkooraSwOfflineReady = true;
          window.dispatchEvent(new CustomEvent('hymkoora:sw-offline-ready'));
        }
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'activated' || installing.state === 'installed') {
              window.__hymkooraSwOfflineReady = true;
              window.dispatchEvent(new CustomEvent('hymkoora:sw-offline-ready'));
            }
          });
        });
      })
      .catch(() => {
        // Ignore registration errors in restricted iframes
      });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
