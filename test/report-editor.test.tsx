import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultLabels } from '../src/labels.ts';
import { BugReportEditor, type BugReportDraft } from '../src/report-editor.tsx';

afterEach(cleanup);

type Props = Parameters<typeof BugReportEditor>[0];

function renderEditor(props: Partial<Props> = {}) {
  const onSubmit = vi.fn<(draft: BugReportDraft) => Promise<void>>().mockResolvedValue(undefined);
  render(
    <BugReportEditor
      shot={null}
      captureFailed={false}
      verifiedEmail=""
      defaultEmail=""
      emailMode="required"
      maxImageBytes={10 * 1024 * 1024}
      labels={defaultLabels}
      onRetake={() => {}}
      onCancel={() => {}}
      onSubmit={onSubmit}
      {...props}
    />,
  );
  return { onSubmit: (props.onSubmit as typeof onSubmit | undefined) ?? onSubmit };
}

const send = () => fireEvent.click(screen.getByRole('button', { name: 'Send report' }));

describe('report form', () => {
  it('asks for what went wrong, then an email, before sending', async () => {
    const { onSubmit } = renderEditor();
    send();
    expect((await screen.findByRole('alert')).textContent).toBe('Tell us what went wrong.');

    fireEvent.change(screen.getByLabelText('What went wrong?'), { target: { value: 'Pay does nothing' } });
    send();
    expect((await screen.findByRole('alert')).textContent).toMatch(/email/);
    expect(screen.getByLabelText('Your email').getAttribute('aria-invalid')).toBe('true');

    fireEvent.change(screen.getByLabelText('Your email'), { target: { value: 'not-an-email' } });
    send();
    expect((await screen.findByRole('alert')).textContent).toBe('Enter a valid email address.');

    fireEvent.change(screen.getByLabelText('Your email'), { target: { value: 'ana@example.com' } });
    send();
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0]![0]).toMatchObject({
      message: 'Pay does nothing',
      email: 'ana@example.com',
      emailVerified: false,
      honeypot: '',
      screenshot: null,
      original: null,
      annotationCount: 0,
      captureMethod: 'none',
    });
  });

  it('pre-fills the email, makes it optional, and hides it once verified', async () => {
    renderEditor({ captureFailed: true, defaultEmail: 'chat@example.com', emailMode: 'optional' });
    expect((screen.getByLabelText('Your email (optional)') as HTMLInputElement).value).toBe('chat@example.com');
    expect(screen.getByText(/couldn't take a screenshot/)).toBeTruthy();
    cleanup();

    const { onSubmit } = renderEditor({ verifiedEmail: 'verified@example.com', defaultEmail: 'old@example.com' });
    expect(screen.queryByLabelText(/Your email/)).toBeNull();
    expect(screen.getByText('verified@example.com')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('What went wrong?'), { target: { value: 'Broken' } });
    send();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0]![0]).toMatchObject({ email: 'verified@example.com', emailVerified: true });
  });

  it('has no email field when the email is off', async () => {
    const { onSubmit } = renderEditor({ emailMode: 'off', defaultEmail: 'ignored@example.com' });
    expect(screen.queryByLabelText(/Your email/)).toBeNull();
    fireEvent.change(screen.getByLabelText('What went wrong?'), { target: { value: 'Broken' } });
    send();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0]![0].email).toBe('');
  });

  it('shows the error from onSubmit next to the field it names', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error('Enter a valid email address.'), { field: 'email' }));
    renderEditor({ onSubmit, emailMode: 'optional' });
    fireEvent.change(screen.getByLabelText('What went wrong?'), { target: { value: 'Broken' } });
    send();
    expect((await screen.findByRole('alert')).textContent).toBe('Enter a valid email address.');
    expect(screen.getByLabelText('Your email (optional)').getAttribute('aria-invalid')).toBe('true');
  });

  it('uses the labels it is given', () => {
    renderEditor({ labels: { ...defaultLabels, send: 'Envoyer', messageLabel: 'Que se passe-t-il ?' } });
    expect(screen.getByRole('button', { name: 'Envoyer' })).toBeTruthy();
    expect(screen.getByLabelText('Que se passe-t-il ?')).toBeTruthy();
  });
});
