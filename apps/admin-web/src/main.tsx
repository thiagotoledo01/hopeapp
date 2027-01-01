import './presence-entry';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { tokens } from '../../../packages/shared/src/index';
import './styles.css';

for (const [theme, colors] of Object.entries(tokens)) {
  for (const [name, color] of Object.entries(colors)) document.documentElement.style.setProperty(`--${theme}-${name}`, color);
}
createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);

if (window.isSecureContext && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/hope-admin-sw.js').catch(() => {
    // The panel still works in the browser if installation is unsupported.
  });
}
