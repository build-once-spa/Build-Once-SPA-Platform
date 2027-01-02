/** Typed copy keys for Flight-Test FMV player controls, ARIA labels, and telemetry cards. */
export const FMV_LABEL_KEY = /*#__PURE__*/ Object.freeze({
  SECTION_ARIA: 'fmv.sectionAria',
  SENSOR_TABLIST_ARIA: 'fmv.sensorTablistAria',
  BROWSE_LOCAL_BTN: 'fmv.browseLocalBtn',
  VIEWPORT_ARIA: 'fmv.viewportAria',
  CONTROLS_GROUP_ARIA: 'fmv.controlsGroupAria',
  SCRUBBER_ARIA: 'fmv.scrubberAria',
  PLAY_ARIA: 'fmv.playAria',
  PAUSE_ARIA: 'fmv.pauseAria',
  PLAY_TITLE: 'fmv.playTitle',
  PAUSE_TITLE: 'fmv.pauseTitle',
  JUMP_BACK_ARIA: 'fmv.jumpBackAria',
  JUMP_FWD_ARIA: 'fmv.jumpFwdAria',
  FRAME_BACK_ARIA: 'fmv.frameBackAria',
  FRAME_FWD_ARIA: 'fmv.frameFwdAria',
  MUTE_ARIA: 'fmv.muteAria',
  UNMUTE_ARIA: 'fmv.unmuteAria',
  TAG_MARKER_ARIA: 'fmv.tagMarkerAria',
  EXPORT_MARKERS_ARIA: 'fmv.exportMarkersAria',
  RATE_SELECT_ARIA: 'fmv.rateSelectAria',
  FULLSCREEN_ARIA: 'fmv.fullscreenAria',
  DEBRIEF_STRIP_ARIA: 'fmv.debriefStripAria',
  TELEMETRY_CARD_ARIA: 'fmv.telemetryCardAria',
} as const);

/** Union of valid FMV console copy keys. */
export type FmvLabelKey = (typeof FMV_LABEL_KEY)[keyof typeof FMV_LABEL_KEY];

/** Optional translator callback for localizing FMV console labels. */
export type FmvTranslator = (key: FmvLabelKey) => string;

/** Default English copy catalog for the Flight-Test FMV console. */
export const DEFAULT_FMV_LABELS: Readonly<Record<FmvLabelKey, string>> = /*#__PURE__*/ Object.freeze({
  [FMV_LABEL_KEY.SECTION_ARIA]: 'Flight-Test FMV Video and Telemetry Console',
  [FMV_LABEL_KEY.SENSOR_TABLIST_ARIA]: 'FMV Sensor Source',
  [FMV_LABEL_KEY.BROWSE_LOCAL_BTN]: 'Browse Local File',
  [FMV_LABEL_KEY.VIEWPORT_ARIA]: 'Flight-test FMV cinema player — double-click or press F for fullscreen',
  [FMV_LABEL_KEY.CONTROLS_GROUP_ARIA]: 'Integrated Video Playback Controls',
  [FMV_LABEL_KEY.SCRUBBER_ARIA]: 'Flight-test timeline scrubber',
  [FMV_LABEL_KEY.PLAY_ARIA]: 'Play playback (Space)',
  [FMV_LABEL_KEY.PAUSE_ARIA]: 'Pause playback (Space)',
  [FMV_LABEL_KEY.PLAY_TITLE]: 'Play (Space)',
  [FMV_LABEL_KEY.PAUSE_TITLE]: 'Pause (Space)',
  [FMV_LABEL_KEY.JUMP_BACK_ARIA]: 'Seek back 5 seconds (Left Arrow)',
  [FMV_LABEL_KEY.JUMP_FWD_ARIA]: 'Seek forward 5 seconds (Right Arrow)',
  [FMV_LABEL_KEY.FRAME_BACK_ARIA]: 'Step back 1 frame (,)',
  [FMV_LABEL_KEY.FRAME_FWD_ARIA]: 'Step forward 1 frame (.)',
  [FMV_LABEL_KEY.MUTE_ARIA]: 'Mute local video (M)',
  [FMV_LABEL_KEY.UNMUTE_ARIA]: 'Unmute local video (M)',
  [FMV_LABEL_KEY.TAG_MARKER_ARIA]: 'Bookmark anomaly frame (B)',
  [FMV_LABEL_KEY.EXPORT_MARKERS_ARIA]: 'Export debrief markers JSON',
  [FMV_LABEL_KEY.RATE_SELECT_ARIA]: 'Playback speed',
  [FMV_LABEL_KEY.FULLSCREEN_ARIA]: 'Toggle fullscreen (F)',
  [FMV_LABEL_KEY.DEBRIEF_STRIP_ARIA]: 'Offline Local File Drop Hint',
  [FMV_LABEL_KEY.TELEMETRY_CARD_ARIA]: 'Synchronized Telemetry Readout',
});

const FMV_KEY_SET: ReadonlySet<string> = new Set<string>(Object.values(FMV_LABEL_KEY));

/** Type guard verifying whether an arbitrary value is a known FmvLabelKey. */
export const isFmvLabelKey = (value: unknown): value is FmvLabelKey => {
  return typeof value === 'string' && FMV_KEY_SET.has(value);
};

/** Resolves an FMV console label via optional translator `t`, falling back to defaults. */
export const resolveFmvLabel = (key: FmvLabelKey, t?: FmvTranslator): string => {
  return t?.(key) ?? DEFAULT_FMV_LABELS[key];
};
