import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './screens/App';
import { LanguageProvider } from './i18n';
import '@fontsource-variable/inter/wght.css';
import './styles.css';
import './themes.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LanguageProvider><App /></LanguageProvider>
  </React.StrictMode>,
);
