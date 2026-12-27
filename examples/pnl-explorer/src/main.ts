import { mountPnlExplorer } from './app/pnlApp.ts';

if (typeof document !== 'undefined') {
  mountPnlExplorer(document.getElementById('pnl-root'));
}
