import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { cleanVersionParam } from './lib/appVersion';

// opened through the update reload (?v=<build>): keep the address clean
cleanVersionParam();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
