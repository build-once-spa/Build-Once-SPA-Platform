import { buildGlossaryDictionary, renderDemoGlossaryPanel } from '../../shared/index.ts';

/** Formal expansion and plain-English explanation for a defense/cloud domain term. */
export interface MissionGlossaryTerm {
  term: string;
  formalExpansion: string;
  plainLanguage: string;
}

/** Authoritative defense, GovCloud, and flight-test terminology paired with plain-English meanings. */
export const MISSION_GLOSSARY_TERMS: ReadonlyArray<MissionGlossaryTerm> = Object.freeze([
  {
    term: 'NIPR',
    formalExpansion: 'Non-classified Internet Protocol Router Network',
    plainLanguage: 'Standard unclassified development and corporate network where teams write and compile code first.',
  },
  {
    term: 'Sovereign Cloud IL4 / IL5',
    formalExpansion: 'US-Sovereign Impact Level 4 / 5 Enclaves',
    plainLanguage: 'Isolated US-sovereign cloud regions (across AWS GovCloud, GCP Assured Workloads, or Azure Government) cleared for Controlled Unclassified Information (CUI) and national-security workloads.',
  },
  {
    term: 'SCIF (Air-Gapped High-Side)',
    formalExpansion: 'Sensitive Compartmented Information Facility',
    plainLanguage: 'Physically disconnected secure network with zero internet access — software arrives via reviewed file transfer and cannot call external CDNs.',
  },
  {
    term: 'ATO & SHA-256 Provenance',
    formalExpansion: 'Authority to Operate & Cryptographic Digest Verification',
    plainLanguage: 'Formal security approval to run software on a classified network. Rebuilding code changes its SHA-256 fingerprint and forces costly re-approval.',
  },
  {
    term: 'Build-Once SPA',
    formalExpansion: 'Runtime Base-Path Single-Page Application',
    plainLanguage: 'A web app compiled once whose asset URLs adapt automatically at runtime, so the exact same approved bundle runs at /, /previews/pr-208/, /scif-enclave/, or local file://.',
  },
  {
    term: 'FMV',
    formalExpansion: 'Full-Motion Video',
    plainLanguage: 'Continuous aircraft or sensor video streams reviewed frame-by-frame alongside synchronized flight telemetry.',
  },
  {
    term: 'EO / IR & FLIR',
    formalExpansion: 'Electro-Optical / Infrared & Forward-Looking Infrared',
    plainLanguage: 'Daylight optical camera feeds (EO) and heat-signature thermal camera feeds (IR / FLIR) mounted on aircraft gimbals.',
  },
  {
    term: 'Private Origin Gate',
    formalExpansion: 'Origin Access Control / Signed Edge Ingress',
    plainLanguage: 'Locks private object storage so only an authenticated CDN edge can read files — never exposed to the public internet.',
  },
  {
    term: 'NAT Gateway',
    formalExpansion: 'Network Address Translation Gateway',
    plainLanguage: 'A fixed-cost VPC router (~$32–$45/mo per availability zone before traffic) that static object-storage and edge CDN sites avoid completely.',
  },
  {
    term: 'Zero-Egress / Zero-Iframe',
    formalExpansion: 'Self-Contained Offline Browser Execution',
    plainLanguage: 'The console plays local video files directly inside the browser with zero third-party embeds, zero cloud uploads, and zero outbound requests.',
  },
]);

/** `@openwebclient/ui-kit` dictionary derived from the authoritative defense & GovCloud glossary terms. */
export const MISSION_GLOSSARY_DICT = buildGlossaryDictionary(MISSION_GLOSSARY_TERMS);

/** Renders a compact collapsible bottom formal + plain-English glossary panel for cold readers. */
export function renderMissionGlossaryHtml(): string {
  return renderDemoGlossaryPanel(
    MISSION_GLOSSARY_DICT,
    'Terminology & Plain-English Reference',
    'Formal expansions & clear meanings for defense, sovereign cloud & flight-test terms',
  );
}
