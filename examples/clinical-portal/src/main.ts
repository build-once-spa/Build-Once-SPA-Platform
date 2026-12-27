import { mountClinicalPortal } from './app/portalApp.ts';

if (typeof document !== 'undefined') {
  mountClinicalPortal(document.getElementById('portal-root'));
}
