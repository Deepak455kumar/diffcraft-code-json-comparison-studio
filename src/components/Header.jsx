import React from 'react';
import {
  BookIcon,
  DiffCraftLogo,
  FlaskIcon,
  HomeIcon,
  InfoIcon,
  LayersIcon,
  MoonIcon,
  SunIcon
} from './Icons.jsx';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', targetId: 'home-studio', Icon: HomeIcon },
  { id: 'features', label: 'Features', targetId: 'features-section', Icon: LayersIcon },
  { id: 'examples', label: 'Examples', targetId: 'examples-section', Icon: BookIcon },
  { id: 'about', label: 'About', targetId: 'about-section', Icon: InfoIcon }
];

export default function Header({ activeNav, onNavigate, onLoadSample, theme, onToggleTheme }) {
  return (
    <header className="top-header">
      <div className="top-header-inner">
        <a
          href="#home-studio"
          className="brand-link"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('home', 'home-studio');
          }}
        >
          <DiffCraftLogo className="brand-logo" />
          <span className="brand-name">DiffCraft</span>
          <span className="brand-divider" aria-hidden="true" />
          <span className="brand-subtitle">Code &amp; JSON Comparison Studio</span>
        </a>

        <nav className="primary-nav" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, targetId, Icon }) => {
            const isActive = activeNav === id;
            return (
              <a
                key={id}
                href={`#${targetId}`}
                className={`nav-pill ${isActive ? 'is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(id, targetId);
                }}
              >
                <Icon size={15} />
                <span>{label}</span>
              </a>
            );
          })}
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="btn-outline-purple header-sample-btn"
            onClick={onLoadSample}
            data-testid="header-load-sample"
          >
            <FlaskIcon size={15} />
            <span>Load Sample</span>
          </button>

          <button
            type="button"
            className="theme-toggle-pill"
            onClick={onToggleTheme}
            role="switch"
            aria-checked={theme === 'dark'}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            data-testid="theme-toggle"
          >
            <span className={`theme-icon-slot ${theme === 'light' ? 'is-selected' : ''}`}>
              <SunIcon size={15} />
            </span>
            <span className={`theme-icon-slot is-moon ${theme === 'dark' ? 'is-selected' : ''}`}>
              <MoonIcon size={14} />
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
