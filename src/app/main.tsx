import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { startUpdates } from './update';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import './styles/tokens.css';
import './styles/app.css';

startUpdates();
createRoot(document.getElementById('app')!).render(<StrictMode><App /></StrictMode>);
