import { mountBioWorkbench } from './app/bioApp.ts';

if (typeof document !== 'undefined') {
  mountBioWorkbench(document.getElementById('bio-root'));
}
