/** Typed copy keys for Flight-Test FMV player controls, ARIA labels, and telemetry cards. */
export const FMV_LABEL_KEYS = [
  'fmv.sectionAria',
  'fmv.sensorTablistAria',
  'fmv.browseLocalBtn',
  'fmv.viewportAria',
  'fmv.controlsGroupAria',
  'fmv.scrubberAria',
  'fmv.playAria',
  'fmv.pauseAria',
  'fmv.playTitle',
  'fmv.pauseTitle',
  'fmv.jumpBackAria',
  'fmv.jumpFwdAria',
  'fmv.frameBackAria',
  'fmv.frameFwdAria',
  'fmv.muteAria',
  'fmv.unmuteAria',
  'fmv.tagMarkerAria',
  'fmv.exportMarkersAria',
  'fmv.rateSelectAria',
  'fmv.fullscreenAria',
  'fmv.debriefStripAria',
  'fmv.telemetryCardAria',
] as const;

/** Union of valid FMV console copy keys. */
export type FmvLabelKey = (typeof FMV_LABEL_KEYS)[number];

/** Optional translator callback for localizing FMV console labels. */
export type FmvTranslator = (key: FmvLabelKey) => string;

/** Default English copy catalog for the Flight-Test FMV console. */
export const DEFAULT_FMV_LABELS: Readonly<Record<FmvLabelKey, string>> = Object.freeze({
  'fmv.sectionAria': 'Flight-Test FMV Video and Telemetry Console',
  'fmv.sensorTablistAria': 'FMV Sensor Source',
  'fmv.browseLocalBtn': 'Browse Local File',
  'fmv.viewportAria': 'Flight-test FMV cinema player — double-click or press F for fullscreen',
  'fmv.controlsGroupAria': 'Integrated Video Playback Controls',
  'fmv.scrubberAria': 'Flight-test timeline scrubber',
  'fmv.playAria': 'Play playback (Space)',
  'fmv.pauseAria': 'Pause playback (Space)',
  'fmv.playTitle': 'Play (Space)',
  'fmv.pauseTitle': 'Pause (Space)',
  'fmv.jumpBackAria': 'Seek back 5 seconds (Left Arrow)',
  'fmv.jumpFwdAria': 'Seek forward 5 seconds (Right Arrow)',
  'fmv.frameBackAria': 'Step back 1 frame (,)',
  'fmv.frameFwdAria': 'Step forward 1 frame (.)',
  'fmv.muteAria': 'Mute local video (M)',
  'fmv.unmuteAria': 'Unmute local video (M)',
  'fmv.tagMarkerAria': 'Bookmark anomaly frame (B)',
  'fmv.exportMarkersAria': 'Export debrief markers JSON',
  'fmv.rateSelectAria': 'Playback speed',
  'fmv.fullscreenAria': 'Toggle fullscreen (F)',
  'fmv.debriefStripAria': 'Offline Local File Drop Hint',
  'fmv.telemetryCardAria': 'Synchronized Telemetry Readout',
});

const FMV_KEY_SET: ReadonlySet<string> = new Set(FMV_LABEL_KEYS);

/** Type guard verifying whether an arbitrary string is a known FmvLabelKey. */
export const isFmvLabelKey = (value: string): value is FmvLabelKey => {
  return FMV_KEY_SET.has(value);
};

/** Resolves an FMV console label via optional translator `t`, falling back to defaults. */
export const resolveFmvLabel = (key: FmvLabelKey, t?: FmvTranslator): string => {
  return t?.(key) ?? DEFAULT_FMV_LABELS[key];
};
