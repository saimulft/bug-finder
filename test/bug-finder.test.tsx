import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BugFinder, BugFinderError, type BugReport } from '../src/index.ts';

beforeEach(() => {
  // jsdom cannot draw the page, so the screenshot fails and the form offers to add one instead.
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('BugFinder', () => {
  it('goes from the selection to the form to the sent card', async () => {
    const onSubmit = vi.fn(async (report: BugReport) => {
      void report;
      return { detail: 'Ticket #12 is open.', link: { href: 'https://example.com/t/12', label: 'Follow the ticket' } };
    });
    const onClose = vi.fn();
    const onSent = vi.fn();
    render(<BugFinder onSubmit={onSubmit} onClose={onClose} onSent={onSent} email="off" />);

    expect(screen.getByRole('dialog', { name: 'Select the problem area' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Whole screen' }));
    expect(await screen.findByText(/couldn't take a screenshot/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('What went wrong?'), { target: { value: '  Checkout button is grey  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));

    expect(await screen.findByText('Ticket #12 is open.')).toBeTruthy();
    const report = onSubmit.mock.calls[0]![0];
    expect(report).toMatchObject({
      message: 'Checkout button is grey',
      email: '',
      captureMethod: 'none',
      selection: null,
      scroll: null,
      page: { url: 'http://localhost:3000/', referrer: '' },
    });
    expect(report.env.device).toBe('desktop');
    expect(onSent).toHaveBeenCalledWith(report);
    expect(screen.getByRole('link', { name: /Follow the ticket/ }).getAttribute('href')).toBe(
      'https://example.com/t/12',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps the form open with the error a failed onSubmit throws', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new BugFinderError('Tell us a bit more.', 'message'));
    render(<BugFinder onSubmit={onSubmit} onClose={() => {}} email="off" />);
    fireEvent.click(screen.getByRole('button', { name: 'Whole screen' }));
    fireEvent.change(await screen.findByLabelText('What went wrong?'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Tell us a bit more.');
    await waitFor(() => expect(screen.getByLabelText('What went wrong?').getAttribute('aria-invalid')).toBe('true'));
  });

  it('closes from the selection with Escape', () => {
    const onClose = vi.fn();
    render(<BugFinder onSubmit={() => {}} onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders its own styles and leaves itself out of screenshots', () => {
    const { container } = render(
      <BugFinder onSubmit={() => {}} onClose={() => {}} style={{ '--bf-accent': '#7c3aed' }} />,
    );
    const root = container.querySelector('.bf-root') as HTMLElement;
    expect(root.hasAttribute('data-bugfinder-ignore')).toBe(true);
    expect(root.style.getPropertyValue('--bf-accent')).toBe('#7c3aed');
    expect(root.querySelector('style')?.textContent).toContain('.bf-root .bf-dialog');
  });
});
