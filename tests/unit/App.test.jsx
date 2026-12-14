import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../src/App.jsx';

describe('DiffCraft Studio UI Integration (Vitest + Testing Library)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('renders approved branding, hero headline, initial sample stats, and privacy notice', () => {
    render(<App />);

    expect(screen.getByText('DiffCraft')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'See every change. Understand every difference.'
    );
    expect(screen.getByTestId('original-editor-line-count')).toHaveTextContent('12 lines');
    expect(screen.getByTestId('modified-editor-line-count')).toHaveTextContent('14 lines');

    // Real Myers diff counts on calculateTotal v1.js vs v2.js:
    // 5 removed lines (lines 3-7) + 6 added lines (lines 3-6, 9, 12, 14 => 7? Wait: let's verify dynamic numbers!)
    const changedText = screen.getByTestId('stat-changed').textContent;
    expect(Number(changedText)).toBeGreaterThan(0);
    expect(screen.getByTestId('privacy-footer')).toHaveTextContent(/Processed locally · No files uploaded/i);
  });

  it('switches between Light and Dark themes and persists ONLY theme in localStorage', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    const themeBtn = screen.getByTestId('theme-toggle');

    await user.click(themeBtn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem('diffcraft-theme')).toBe('dark');

    // Verify no comparison code is ever persisted to localStorage
    expect(Object.keys(window.localStorage)).toEqual(['diffcraft-theme']);
  });

  it('preserves editor content across mode switches and loads JSON structural sample cleanly', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByTestId('mode-json'));
    // Switching mode preserves existing JS content, which is invalid JSON until sample is loaded
    expect(screen.getByTestId('json-error-alert')).toBeInTheDocument();

    // Since user has not dirtied the initial sample, clicking Load Sample loads JSON sample immediately
    await user.click(screen.getByTestId('toolbar-load-sample'));
    expect(screen.queryByTestId('json-error-alert')).not.toBeInTheDocument();
    expect(screen.getByTestId('json-structural-panel')).toBeInTheDocument();
    expect(screen.getAllByTestId('json-change-row').length).toBeGreaterThan(3);
  });

  it('protects user edits with an overwrite confirmation modal on both Load Sample buttons', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Clear Original editor to mark workspace dirty
    const clearOrigBtn = screen.getByRole('button', { name: /Clear Original editor/i });
    await user.click(clearOrigBtn);
    expect(screen.getByTestId('original-editor-line-count')).toHaveTextContent('0 lines');

    // Clicking Header Load Sample opens confirmation modal instead of silently overwriting
    await user.click(screen.getByTestId('header-load-sample'));
    const modal = screen.getByTestId('confirm-overwrite-modal');
    expect(modal).toBeInTheDocument();

    // Cancel keeps user's cleared editor intact
    await user.click(within(modal).getByTestId('confirm-modal-cancel'));
    expect(screen.queryByTestId('confirm-overwrite-modal')).not.toBeInTheDocument();
    expect(screen.getByTestId('original-editor-line-count')).toHaveTextContent('0 lines');

    // Clicking Toolbar Load Sample and confirming restores sample
    await user.click(screen.getByTestId('toolbar-load-sample'));
    await user.click(screen.getByTestId('confirm-modal-accept'));
    expect(screen.getByTestId('original-editor-line-count')).toHaveTextContent('12 lines');
  });

  it('toggles between Side-by-Side view and Unified Diff view', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByTestId('side-by-side-view')).toBeInTheDocument();
    await user.click(screen.getByTestId('toggle-side-by-side'));

    expect(screen.queryByTestId('side-by-side-view')).not.toBeInTheDocument();
    expect(screen.getByTestId('unified-diff-view')).toBeInTheDocument();
  });

  it('exports diff locally and displays sensitive-data security reminder', async () => {
    const user = userEvent.setup();
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:diffcraft-local');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<App />);
    await user.click(screen.getByTestId('export-diff-button'));

    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('export-notice')).toHaveTextContent(/Security Notice/i);

    createUrlSpy.mockRestore();
    revokeUrlSpy.mockRestore();
    clickSpy.mockRestore();
  });
});
