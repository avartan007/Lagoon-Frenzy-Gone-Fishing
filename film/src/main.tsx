import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { FilmPlayer } from './Film';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FilmPlayer />
  </StrictMode>
);
