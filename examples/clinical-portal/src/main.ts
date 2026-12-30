import { mountClinicalPortal } from './app/portalApp.ts';

if (typeof document !== 'undefined') {
  void mountClinicalPortal(document.getElementById('portal-root'));
}
