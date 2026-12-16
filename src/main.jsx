import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Register Offline PWA Service Worker on Web / iOS Home Screen (skip inside Desktop Electron)
if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  !window.crossTuneDesktop?.isDesktop &&
  window.location.protocol === 'https:'
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
