import React from 'react';
import { createRoot } from 'react-dom/client';
import { StudioApp } from './studio/StudioApp';
import { LanguageProvider } from './i18n';
import '@fontsource-variable/inter/wght.css';
import './styles.css';
import './themes.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LanguageProvider><StudioApp /></LanguageProvider>
  </React.StrictMode>,
);
