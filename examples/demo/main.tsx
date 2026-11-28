import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BugFinder, type BugFinderLabels, type BugFinderStyle } from '../../src/index.ts';

// Try bug-finder on a made-up billing app: `npm run demo`, then click "Report a bug".
// URL options: ?theme=dark, ?accent=violet, ?lang=fr, ?open=1 (start right away).

const params = new URLSearchParams(window.location.search);
const dark = params.get('theme') === 'dark';
if (dark) document.documentElement.dataset.theme = 'dark';

const darkTheme: BugFinderStyle = {
  '--bf-bg': '#111a2e',
  '--bf-fg': '#e2e8f0',
  '--bf-muted': '#1c2740',
  '--bf-muted-fg': '#94a3b8',
  '--bf-border': '#24324f',
  '--bf-input': '#334366',
  '--bf-field': '#0b1120',
  '--bf-accent': '#6366f1',
  '--bf-ring': '#818cf8',
  '--bf-backdrop': 'rgba(2, 6, 23, 0.7)',
};
const violet: BugFinderStyle = { '--bf-accent': '#7c3aed', '--bf-ring': '#7c3aed', '--bf-selection': '#a78bfa' };
const french: Partial<BugFinderLabels> = {
  dialogTitle: 'Signaler un bug',
  selectHint: 'Encadrez le problème',
  selectEscHint: '· Échap pour annuler',
  wholeScreen: 'Tout l’écran',
  messageLabel: 'Que s’est-il passé ?',
  messagePlaceholder: 'Ex. : le total affiche NaN après le code promo',
  emailLabel: 'Votre e-mail',
  emailOptional: ' (facultatif)',
  emailHelp: 'Pour vous prévenir quand c’est corrigé.',
  hintDraw: 'Dessinez sur la capture pour montrer le problème (facultatif).',
  toolBox: 'Cadre',
  toolArrow: 'Flèche',
  toolPen: 'Crayon',
  toolText: 'Texte',
  toolHide: 'Masquer',
  undo: 'Annuler',
  clear: 'Effacer',
  retake: 'Reprendre',
  send: 'Envoyer',
};

function Ledgerly() {
  const [open, setOpen] = useState(params.get('open') === '1');
  const style = { ...(dark ? darkTheme : {}), ...(params.get('accent') === 'violet' ? violet : {}) };
  return (
    <div className="app">
      <aside className="side">
        <p className="logo">
          <span>L</span>Ledgerly
        </p>
        <div className="nav">Overview</div>
        <div className="nav on">Invoices</div>
        <div className="nav">Customers</div>
        <div className="nav">Payouts</div>
        <div className="nav">Settings</div>
      </aside>
      <main className="main">
        <div className="top">
          <div>
            <div className="crumb">Invoices / Northwind Coffee</div>
            <h1>Invoice INV-2041</h1>
          </div>
          <span className="pill">Due in 3 days</span>
        </div>
        <div className="grid">
          <section className="card">
            <h2>Line items</h2>
            <table>
              <tbody>
                <tr>
                  <td>Espresso beans, 12 × 1 kg</td>
                  <td>$264.00</td>
                </tr>
                <tr>
                  <td>Oat milk, 24 cartons</td>
                  <td>$71.76</td>
                </tr>
                <tr>
                  <td>Paper cups, 1,000</td>
                  <td>$48.50</td>
                </tr>
                <tr className="sub">
                  <td>Subtotal</td>
                  <td>$384.26</td>
                </tr>
                <tr className="sub coupon">
                  <td>Coupon SPRING15</td>
                  <td>−15%</td>
                </tr>
                <tr className="total">
                  <td>Total due</td>
                  <td className="nan">$NaN</td>
                </tr>
              </tbody>
            </table>
            <button type="button" className="btn">
              Pay invoice
            </button>
          </section>
          <section className="card">
            <h2>Payment method</h2>
            <p className="field">Card</p>
            <p className="value">4242 4242 4242 4242</p>
            <p className="field">Billing email</p>
            <p className="value">accounts@northwind.coffee</p>
            <p className="field">API key</p>
            <p className="value" data-bugfinder-hide="">
              sk_live_51Hx9QeTq2vZ
            </p>
            <div className="note">Payments over $250 need two approvals. Approver: Ana Silva.</div>
          </section>
          <section className="card wide">
            <h2>Activity</h2>
            <ul className="activity">
              <li>
                <b>Coupon SPRING15 applied</b> by Ana Silva<span>Today, 09:42</span>
              </li>
              <li>
                <b>Invoice sent</b> to accounts@northwind.coffee<span>Yesterday, 16:05</span>
              </li>
              <li>
                <b>Line item added:</b> Paper cups, 1,000<span>Yesterday, 15:58</span>
              </li>
              <li>
                <b>Invoice created</b> from order #8812<span>Mon, 11:20</span>
              </li>
            </ul>
          </section>
        </div>
      </main>
      {!open ? (
        <button type="button" className="launcher" data-bugfinder-ignore="" onClick={() => setOpen(true)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m8 2 1.88 1.88M14.12 3.88 16 2M9 7.13v-1a3.003 3.003 0 1 1 6 0v1" />
            <path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6M12 20v-9M6.53 9C4.6 8.8 3 7.1 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M20.97 5c0 2.1-1.6 3.8-3.5 4M22 13h-4M17.2 17c2.1.1 3.8 1.9 3.8 4" />
          </svg>
          Report a bug
        </button>
      ) : null}
      {open ? (
        <BugFinder
          email="optional"
          defaultEmail="ana@northwind.coffee"
          labels={params.get('lang') === 'fr' ? french : undefined}
          style={style}
          onClose={() => setOpen(false)}
          onSubmit={async (report) => {
            console.log('bug-finder report', report);
            await new Promise((resolve) => setTimeout(resolve, 600));
            return {
              detail: `Report #128 is open. We'll email ${report.email || 'you'} when it's fixed.`,
              link: { href: '#report-128', label: 'Follow the report' },
            };
          }}
        />
      ) : null}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Ledgerly />);
