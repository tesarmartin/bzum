import './compat.ts';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { countVisit } from './net/visit.ts';
import { App } from './ui/App.tsx';
import { SafeApp } from './ui/Safe.tsx';

if (!import.meta.env.VITE_DEMO_ONLY) countVisit();
createRoot(document.getElementById('root')!).render(<SafeApp><App /></SafeApp>);
