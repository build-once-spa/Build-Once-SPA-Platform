import { mountMissionConsole } from './app/missionApp.ts';

if (typeof document !== 'undefined') {
  mountMissionConsole(document.getElementById('mission-root'));
}
