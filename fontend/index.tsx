import React from 'react';
import ReactDOM from 'react-dom/client';
import './lib/i18n';
import App from './App';
import { purgeSavedSecrets } from './lib/localStorage';

purgeSavedSecrets();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);