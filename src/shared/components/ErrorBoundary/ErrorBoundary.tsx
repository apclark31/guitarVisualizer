/**
 * ErrorBoundary - Shows a reload prompt instead of a blank page
 *
 * Catches render errors and failed lazy() chunk loads. The latter happen when
 * a deploy replaces hashed files while someone still has the old page open;
 * reloading picks up the new filenames.
 */

import { Component, type ErrorInfo, type ReactNode } from 'react';
import styles from './ErrorBoundary.module.css';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App crashed:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className={styles.container} role="alert">
        <h1 className={styles.title}>Something went wrong</h1>
        <p className={styles.message}>Reloading the page usually fixes this.</p>
        <button className={styles.reloadButton} onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}
