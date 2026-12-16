import 'bootstrap/dist/css/bootstrap.min.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import App from './App.js';

// Hash routes keep deep links reloadable on a static host.
const Router = import.meta.env.MODE === 'demo' ? HashRouter : BrowserRouter;
createRoot(document.getElementById('root')!).render(<StrictMode><Router><App /></Router></StrictMode>);
