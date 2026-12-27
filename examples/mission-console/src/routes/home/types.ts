import type {
  DogfoodDrawerState,
  GuidedTourState,
  ResolvedDisplayLayout,
  RolePerspectiveId,
} from '#shared';
import type { ActionRunStamp } from '#shared';
import type { EnclaveBoundaryVerdict } from '#mission/features/enclave-audit/index';
import type { MissionNetworkProof } from '#mission/shared/api/liveNetworkProof';
import type { EnclaveTargetProfile, FmvSourceTab } from '#mission/shared/data/missionData';

/** Snapshot of active enclave, Sky-High/Single view, SHA provenance, FMV tab, live fetch proof, and ROI state. */
export interface MissionConsoleModel {
  enclave: EnclaveTargetProfile;
  enclaveViewMode: 'sky-high-matrix' | 'single-enclave';
  boundaryVerdicts: ReadonlyArray<EnclaveBoundaryVerdict>;
  resolvedBasePath: string;
  browserPathname: string;
  assetUrl: string;
  versionSha: string;
  networkProof: MissionNetworkProof;
  previewUnlocked: boolean;
  activeSourceId: FmvSourceTab['id'];
  activeClipLabel: string;
  hasLoadedLocalFile?: boolean;
  isPlaying: boolean;
  isMuted?: boolean;
  markers: ReadonlyArray<{ timeSec: number; note: string }>;
  calcEnclaves: number;
  calcReleasesPerMonth: number;
  auditRunStamp?: ActionRunStamp | null;
  activeRole?: RolePerspectiveId;
  rolePerspectiveOpen?: boolean;
  layout?: ResolvedDisplayLayout;
  dogfood?: DogfoodDrawerState;
  tour?: GuidedTourState;
}
