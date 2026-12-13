import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LocalizationProvider } from '../../localization';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { MenuBuilderProvider } from '../../theme/MenuBuilderContext';
import { NotificationProvider } from '../notifications/NotificationProvider';
import ServiceAutopilotPage from './ServiceAutopilotPage';
import '../../index.css';

function ExistingApplicationLink() {
  const location = useLocation();
  useEffect(() => {
    window.location.replace(`./index.html#${location.pathname}${location.search}`);
  }, [location.pathname, location.search]);
  return <p>Opening the existing application…</p>;
}

// The independent entry uses the existing providers and router, without importing App's unrelated screens.
createRoot(document.getElementById('root')!).render(
  <StrictMode><HashRouter><LocalizationProvider><ThemeProvider><MenuBuilderProvider><NotificationProvider>
    <Routes>
      <Route path="/service-autopilot/*" element={<ServiceAutopilotPage />} />
      <Route path="/" element={<Navigate to="/service-autopilot" replace />} />
      <Route path="*" element={<ExistingApplicationLink />} />
    </Routes>
  </NotificationProvider></MenuBuilderProvider></ThemeProvider></LocalizationProvider></HashRouter></StrictMode>,
);
