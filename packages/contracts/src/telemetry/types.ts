import type { EnvTier } from '../env/index.ts';
import type { TELEMETRY_SEVERITY } from './enums.ts';

/** Standardized telemetry severity classification. */
export type TelemetrySeverity = (typeof TELEMETRY_SEVERITY)[keyof typeof TELEMETRY_SEVERITY];

/** Bounded primitive attributes attached to telemetry events. */
export type TelemetryAttributes = Readonly<Record<string, string | number | boolean | null>>;

/** Versioned, vendor-neutral telemetry envelope emitted across platform and client runtimes. */
export interface TelemetryEnvelope<TPayload = unknown> {
  readonly schemaVersion: string;
  readonly eventName: string;
  readonly timestampIso: string;
  readonly severity?: TelemetrySeverity;
  readonly traceId?: string;
  readonly spanId?: string;
  readonly envTier?: EnvTier;
  readonly attributes?: TelemetryAttributes;
  readonly payload: TPayload;
}

/** Structural telemetry transport sink supporting emission and optional flush. */
export interface TelemetrySink<TPayload = unknown> {
  emit(envelope: TelemetryEnvelope<TPayload>): void | Promise<void>;
  flush?(): void | Promise<void>;
}
