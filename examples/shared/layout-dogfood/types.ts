import type { DisplayDeviceContext, DisplayLayoutMode } from '../display-matrix/index.ts';

/** Device preset descriptor used by the 4-Control Layout Dogfooding Drawer. */
export interface DevicePresetSpec {
  readonly id: string;
  readonly label: string;
  readonly width: number;
  readonly height: number;
  readonly deviceContext: DisplayDeviceContext;
  readonly expectedMode: DisplayLayoutMode;
}

/** Result of executing a live 0 -> 1 breakpoint containment sweep against the mounted DOM. */
export interface ContainmentSweepResult {
  readonly samplesTested: number;
  readonly violationCount: number;
  readonly passed: boolean;
  readonly summary: string;
  readonly samples: ReadonlyArray<{
    readonly scale01: number;
    readonly widthPx: number;
    readonly mode: DisplayLayoutMode;
    readonly violations: number;
  }>;
}

/** Interactive state for the progressively disclosed 4-Control Layout Dogfooding Drawer. */
export interface DogfoodDrawerState {
  isOpen: boolean;
  activePresetId: string | null;
  simWidth: number;
  simHeight: number;
  sweepResult: ContainmentSweepResult | null;
}

/** Minimal structural DOM root contract accepted by layout dogfooding helpers and binders. */
export interface DogfoodRootLike {
  querySelector<T = Element>(selectors: string): T | null;
  querySelectorAll<T = Element>(selectors: string): Iterable<T>;
}

/** Audience persona identifier for the 6-role segmented Role-Perspective Deep Dive switcher. */
export type RolePerspectiveId =
  | 'designer'
  | 'staff'
  | 'em-pm'
  | 'cto'
  | 'founder-ceo'
  | 'academic-researcher';

/** Single quantitative metric tile shown inside a Role-Perspective tab panel. */
export interface RolePerspectiveMetric {
  readonly label: string;
  readonly value: string;
  readonly delta: string;
}

/** Concise 4-bullet perspective + Cost-Benefit metric set rendered one role at a time. */
export interface RolePerspectiveTab {
  readonly id: RolePerspectiveId;
  readonly label: string;
  readonly focusTag: string;
  readonly headline: string;
  readonly bullets: ReadonlyArray<string>;
  readonly metrics: ReadonlyArray<RolePerspectiveMetric>;
}
