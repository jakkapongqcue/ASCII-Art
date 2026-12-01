import { useEffect, useState } from 'react';
import { ARTWORKS, getArtworkById } from './artworks';
import Header from './components/Header';
import GalleryView from './components/GalleryView';
import StagePlayer from './components/StagePlayer';

const THEME_STORAGE_KEY = 'ascii-atelier-theme';

function loadInitialTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'gallery' || saved === 'retro') return saved;
  } catch {
    // Ignore storage errors in restricted environments
  }
  return 'gallery';
}

export default function App() {
  const [theme, setTheme] = useState(loadInitialTheme);
  const [selectedArtworkId, setSelectedArtworkId] = useState(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const activeArtwork = selectedArtworkId ? getArtworkById(selectedArtworkId) : null;

  return (
    <div className="app-shell" data-theme={theme}>
      <Header
        theme={theme}
        onThemeChange={setTheme}
        onGoHome={() => setSelectedArtworkId(null)}
      />

      <main className="main-content">
        {activeArtwork ? (
          <StagePlayer
            artwork={activeArtwork}
            artworks={ARTWORKS}
            theme={theme}
            onBack={() => setSelectedArtworkId(null)}
            onSelectArtwork={(id) => setSelectedArtworkId(id)}
          />
        ) : (
          <GalleryView
            artworks={ARTWORKS}
            theme={theme}
            onSelectArtwork={(id) => setSelectedArtworkId(id)}
          />
        )}
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <span>
            {theme === 'retro'
              ? 'SYSTEM READY // ADD NEW ARTWORKS IN src/artworks/'
              : 'ASCII Atelier · Extensible Animated Monospace Gallery'}
          </span>
          <span>
            Theme: {theme === 'retro' ? 'Retro Terminal (CRT)' : 'Modern Dark Gallery'}
          </span>
        </div>
      </footer>
    </div>
  );
}
