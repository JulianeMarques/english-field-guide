import '@fontsource-variable/inter';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { askApi, type Ask } from './ask';
import './style.css';

const samples = import.meta.env.MODE === 'samples';
const ask: Ask = samples ? (await import('./samples')).askSamples : askApi;

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App ask={ask} samples={samples} />
    </StrictMode>,
);
