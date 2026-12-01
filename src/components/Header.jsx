import { Sparkles, Terminal } from 'lucide-react';

export default function Header({ theme, onThemeChange, onGoHome }) {
  const isRetro = theme === 'retro';

  return (
    <header className="site-header">
      <div className="header-inner">
        <button
          type="button"
          className="brand-btn"
          onClick={onGoHome}
          title="กลับหน้าแกลเลอรี"
        >
          <span className="brand-mark" aria-hidden="true">
            {isRetro ? '>_ ' : '::'}
          </span>
          <span>
            <span className="brand-title">
              {isRetro ? 'ASCII_ATELIER.EXE' : 'ASCII Atelier'}
              {isRetro && <span className="retro-cursor" aria-hidden="true" />}
            </span>
            <span className="brand-subtitle">
              {isRetro ? 'CRT PHOSPHOR GALLERY // TTY0' : 'Animated ASCII Art Gallery'}
            </span>
          </span>
        </button>

        <div className="header-actions">
          <div className="theme-switcher" role="group" aria-label="เลือกธีมการแสดงผล">
            <button
              type="button"
              className={`theme-option${theme === 'gallery' ? ' is-active' : ''}`}
              onClick={() => onThemeChange('gallery')}
              aria-pressed={theme === 'gallery'}
            >
              <Sparkles size={14} />
              <span>Modern Dark</span>
            </button>
            <button
              type="button"
              className={`theme-option${theme === 'retro' ? ' is-active' : ''}`}
              onClick={() => onThemeChange('retro')}
              aria-pressed={theme === 'retro'}
            >
              <Terminal size={14} />
              <span>Retro Terminal</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
