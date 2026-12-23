/**
 * AppHeader - Fret Atlas header with brand, mode tabs, and hamburger menu
 *
 * Mobile: Shows "Fret Atlas" brand. Desktop: Shows mode tabs (Chords/Scales)
 * with underline indicator. Hamburger opens drawer with site-wide navigation
 * (Tour, Feedback, GitHub).
 */

import { useCallback, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useTour } from '../../tour';
import { SettingsDrawer } from '../SettingsDrawer/SettingsDrawer';
import styles from './AppHeader.module.css';

interface NavItem {
  label: string;
  href: string;
  icon?: 'github';
  comingSoon?: boolean;
  action?: 'tour';
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Take the Tour', href: '#', action: 'tour' },
  { label: 'Feedback', href: '#', comingSoon: true },
  { label: 'GitHub', href: 'https://github.com/apclark31/guitarVisualizer', icon: 'github' },
];

export function AppHeader() {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const closeSettings = useCallback(() => setIsSettingsOpen(false), []);
  const location = useLocation();
  const { startChordCompassTour } = useTour();
  // Determine current mode for desktop header
  const isScalesMode = location.pathname.startsWith('/scales');
  const isHarmonyMode = location.pathname.startsWith('/harmony');

  const toggleDrawer = () => setIsDrawerOpen(!isDrawerOpen);
  const closeDrawer = () => setIsDrawerOpen(false);

  const handleTourClick = () => {
    closeDrawer();
    if (!isScalesMode) {
      startChordCompassTour();
    }
  };

  return (
    <>
      <header className={styles.header}>
        <div className={styles.brand}>
          <a href="/" className={styles.brandMobile}>
            <img
              src={`${import.meta.env.BASE_URL}fret-atlas-logo.png`}
              alt=""
              className={styles.brandIcon}
            />
            Fret Atlas
          </a>
          <div className={styles.brandDesktop}>
            <NavLink
              to="/chords/"
              className={({ isActive }) =>
                `${styles.modeTab} ${isActive ? styles.modeTabActive : ''}`
              }
            >
              Chords
            </NavLink>
            <NavLink
              to="/scales/"
              className={({ isActive }) =>
                `${styles.modeTab} ${isActive ? styles.modeTabActive : ''}`
              }
            >
              Scales
            </NavLink>
            <NavLink
              to="/harmony/"
              className={({ isActive }) =>
                `${styles.modeTab} ${isActive ? styles.modeTabActive : ''}`
              }
            >
              Harmony
            </NavLink>
          </div>
        </div>
        <div className={styles.headerActions}>
          <button
            className={styles.menuButton}
            onClick={() => setIsSettingsOpen(true)}
            aria-label="Open settings"
            aria-expanded={isSettingsOpen}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
          <button
            className={styles.menuButton}
            onClick={toggleDrawer}
            aria-label="Open menu"
            aria-expanded={isDrawerOpen}
          >
            <span className={styles.hamburger}>
              <span className={styles.hamburgerLine} />
              <span className={styles.hamburgerLine} />
              <span className={styles.hamburgerLine} />
            </span>
          </button>
        </div>
      </header>

      {/* Drawer overlay */}
      {isDrawerOpen && (
        <div
          className={styles.overlay}
          onClick={closeDrawer}
          aria-hidden="true"
        />
      )}

      {/* Drawer */}
      <nav className={`${styles.drawer} ${isDrawerOpen ? styles.drawerOpen : ''}`}>
        <div className={styles.drawerHeader}>
          <div className={styles.drawerBrand}>
            <span>Fret Atlas</span>
          </div>
          <button
            className={styles.closeButton}
            onClick={closeDrawer}
            aria-label="Close menu"
          >
            <span className={styles.closeIcon}>&times;</span>
          </button>
        </div>
        <ul className={styles.navList}>
          {NAV_ITEMS.map((item) => {
            const isExternal = item.href.startsWith('http');
            const isTourAction = item.action === 'tour';
            const isDisabled = item.comingSoon;

            // Tour action button
            if (isTourAction) {
              const tourDisabled = isScalesMode || isHarmonyMode;
              return (
                <li key={item.label}>
                  <button
                    className={`${styles.navLink} ${tourDisabled ? styles.navLinkDisabled : ''}`}
                    onClick={tourDisabled ? undefined : handleTourClick}
                    disabled={tourDisabled}
                  >
                    <span>{item.label}</span>
                    {tourDisabled && <span className={styles.comingSoon}>Coming Soon</span>}
                  </button>
                </li>
              );
            }

            // External links
            if (isExternal) {
              return (
                <li key={item.label}>
                  <a
                    href={item.href}
                    className={styles.navLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={closeDrawer}
                  >
                    <svg className={styles.githubIcon} viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                    </svg>
                    <span>{item.label}</span>
                  </a>
                </li>
              );
            }

            // Disabled items
            if (isDisabled) {
              return (
                <li key={item.label}>
                  <span className={`${styles.navLink} ${styles.navLinkDisabled}`}>
                    <span>{item.label}</span>
                    <span className={styles.comingSoon}>Coming Soon</span>
                  </span>
                </li>
              );
            }

            return null;
          })}
        </ul>
        <div className={styles.drawerFooter}>
          <span className={styles.drawerVersion}>v2.0</span>
        </div>
      </nav>

      <SettingsDrawer isOpen={isSettingsOpen} onClose={closeSettings} />
    </>
  );
}
