import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CLINICAL_GLOSSARY,
  CLINICAL_PERSPECTIVES,
  bindInPageSectionNav,
  createInitialDogfoodState,
  renderDemoGlossaryPanel,
  renderLayoutDogfoodDrawer,
  renderRolePerspectiveSection,
  resolveDisplayLayout,
  type InPageNavRootLike,
} from '@build-once-spa/example-shared';
import {
  ABAC_PRINCIPALS,
  INSTITUTION_MOUNTS,
  SYNTHETIC_INTAKE_CASES,
  renderClinicalPortalHtml,
} from '@build-once-spa/example-clinical-portal';

interface MockTarget {
  readonly id: string;
  readonly tagName: string;
  open: boolean;
  parentElement: MockTarget | null;
  scrolled: boolean;
  focused: boolean;
  attrs: Record<string, string>;
  scrollIntoView(): void;
  focus(): void;
  hasAttribute(name: string): boolean;
  setAttribute(name: string, val: string): void;
}

interface MockAnchor {
  readonly href: string;
  readonly classes: Set<string>;
  readonly attrs: Record<string, string>;
  readonly listeners: Array<(e: { preventDefault(): void }) => void>;
  getAttribute(name: string): string | null;
  setAttribute(name: string, val: string): void;
  removeAttribute(name: string): void;
  addEventListener(type: string, fn: (e: { preventDefault(): void }) => void): void;
  readonly classList: { toggle(name: string, force?: boolean): void };
}

function makeTarget(id: string, tagName = 'SECTION'): MockTarget {
  return {
    id,
    tagName,
    open: false,
    parentElement: null,
    scrolled: false,
    focused: false,
    attrs: {},
    scrollIntoView() { this.scrolled = true; },
    focus() { this.focused = true; },
    hasAttribute(name: string) { return name in this.attrs; },
    setAttribute(name: string, val: string) { this.attrs[name] = val; },
  };
}

function makeAnchor(href: string): MockAnchor {
  const classes = new Set<string>();
  const attrs: Record<string, string> = { href };
  const listeners: Array<(e: { preventDefault(): void }) => void> = [];
  return {
    href,
    classes,
    attrs,
    listeners,
    getAttribute(name: string) { return attrs[name] ?? null; },
    setAttribute(name: string, val: string) { attrs[name] = val; },
    removeAttribute(name: string) { delete attrs[name]; },
    addEventListener(type: string, fn: (e: { preventDefault(): void }) => void) {
      if (type === 'click') listeners.push(fn);
    },
    classList: {
      toggle(name: string, force?: boolean) {
        if (force === true) classes.add(name);
        else if (force === false) classes.delete(name);
      },
    },
  };
}

describe('Wave 3 Demo Invariants & Clinical Portal Topbar Tabs (#73, RFC-005 §4)', () => {
  it('intercepts Clinical Portal topbar + mobile drawer tabs (#subpath-proof, #abac-proof-results, #cost-model, #role-perspectives), auto-opens <details>, closes drawer, and calls preventDefault', () => {
    const targets: Record<string, MockTarget> = {
      'subpath-proof': makeTarget('subpath-proof'),
      'abac-proof-results': makeTarget('abac-proof-results'),
      'cost-model': makeTarget('cost-model'),
      'role-perspectives': makeTarget('role-perspectives', 'DETAILS'),
    };
    const anchors = [
      '#subpath-proof',
      '#abac-proof-results',
      '#cost-model',
      '#role-perspectives',
    ].map(makeAnchor);
    const mobileDrawer = { hidden: false };
    const backdrop = { hidden: false };
    const navToggleAttrs: Record<string, string> = { 'aria-expanded': 'true' };

    const mockRoot: InPageNavRootLike = {
      querySelectorAll(sel: string) {
        if (sel.includes('a[href^="#"]')) return anchors;
        return [];
      },
      querySelector(sel: string) {
        if (sel === '#mobile-nav-drawer') return mobileDrawer;
        if (sel === '#mobile-nav-backdrop') return backdrop;
        if (sel === '#btn-mobile-nav') return { setAttribute(k: string, v: string) { navToggleAttrs[k] = v; } };
        const id = sel.replace(/^#/, '').replace(/\\/g, '');
        return targets[id] ?? null;
      },
    };

    bindInPageSectionNav(mockRoot);

    for (const anchor of anchors) {
      let prevented = false;
      mobileDrawer.hidden = false;
      backdrop.hidden = false;
      anchor.listeners.forEach((fn) => fn({ preventDefault() { prevented = true; } }));
      const key = anchor.href.slice(1);
      const target = targets[key]!;
      assert.equal(prevented, true, `Expected preventDefault on ${anchor.href}`);
      assert.equal(target.scrolled, true, `Expected scrollIntoView on ${anchor.href}`);
      assert.equal(target.focused, true, `Expected focus on ${anchor.href}`);
      assert.equal(anchor.attrs['aria-current'], 'location', `Expected aria-current="location" on ${anchor.href}`);
      assert.equal(mobileDrawer.hidden, true, 'Expected open mobile drawer to close on in-page nav click');
    }

    assert.equal(targets['role-perspectives']!.open, true, 'Clicking #role-perspectives must auto-open <details>');
    assert.equal(navToggleAttrs['aria-expanded'], 'false', 'Closing drawer must reset aria-expanded');
  });

  it('disables dogfood presets, WxH, rotate, and scale scrubber when Strict Binding is ON and unlocks them when OFF (RFC-005 §4.1)', () => {
    const state = createInitialDogfoodState();
    state.isOpen = true;
    const lockedLayout = resolveDisplayLayout({ clientClass: 'desktop', inputMode: 'pointer' }, { width: 1280, height: 800 });
    assert.equal(lockedLayout.strictBinding, true);

    const lockedHtml = renderLayoutDogfoodDrawer(lockedLayout, state);
    assert.ok(lockedHtml.includes('id="dogfood-lock-reason"'), 'Locked drawer must render plain-language reason note');
    assert.ok(lockedHtml.includes('id="dogfood-scale"') && lockedHtml.includes('disabled aria-disabled="true"'));
    assert.equal((lockedHtml.match(/disabled aria-disabled="true"/g) ?? []).length >= 9, true, 'All 5 presets + width + height + rotate + scale must be disabled');

    const unlockedLayout = { ...lockedLayout, strictBinding: false };
    const unlockedHtml = renderLayoutDogfoodDrawer(unlockedLayout, state);
    assert.equal(unlockedHtml.includes('disabled aria-disabled="true"'), false, 'Turning Strict Binding OFF must unlock all controls');
    assert.ok(unlockedHtml.includes('Continuous 0 to 1 layout scale (320px to 1920px linear)'));
    assert.ok(unlockedHtml.includes('left:0.0%">0.00 (320px)'));
    assert.ok(unlockedHtml.includes('left:20.0%">0.20'));
    assert.ok(unlockedHtml.includes('left:44.0%">0.44'));
    assert.ok(unlockedHtml.includes('left:70.0%">0.70'));
    assert.ok(unlockedHtml.includes('left:100.0%">1.00 (1920px)'));
  });

  it('renders top-of-page collapsed-by-default 6-Role <details id="role-perspectives"> with 6 light-DOM [role="tab"] buttons and bottom glossary panel (RFC-005 §4.2 & §4.4)', () => {
    const roleHtml = renderRolePerspectiveSection(CLINICAL_PERSPECTIVES, 'staff', '6-Role Stakeholder Deep Dive', 'Subtitle');
    assert.ok(roleHtml.includes('<details class="panel role-panel perspective-disclosure" id="role-perspectives" data-glossary-skip="true"'));
    assert.equal(roleHtml.includes(' open>'), false, '6-Role Deep Dive must be collapsed by default');
    assert.equal((roleHtml.match(/role="tab"/g) ?? []).length, 6, 'Must expose all 6 light-DOM [role="tab"] elements');
    assert.ok(roleHtml.includes('Click to Expand') && roleHtml.includes('Click to Collapse'));

    const openRoleHtml = renderRolePerspectiveSection(CLINICAL_PERSPECTIVES, 'cto', '6-Role Stakeholder Deep Dive', 'Subtitle', true);
    assert.ok(openRoleHtml.includes(' open>'), 'Persisted isOpen=true must keep <details> open across re-renders');

    const glossaryHtml = renderDemoGlossaryPanel(CLINICAL_GLOSSARY, 'Terminology & Plain-English Reference', 'Clinical terms');
    assert.ok(glossaryHtml.includes('<details class="panel glossary-panel" id="demo-glossary" data-glossary-skip="true"'));
    assert.equal(glossaryHtml.includes(' open>'), false, 'Bottom glossary must be collapsed by default');

    const portalHtml = renderClinicalPortalHtml({
      activeMount: INSTITUTION_MOUNTS[0]!,
      resolvedBasePath: '/hospital-north',
      browserPathname: '/Build-Once-SPA-Platform/hospital-north/cases',
      assetUrl: '/hospital-north/assets/clinical-portal.js',
      previewUnlocked: false,
      abacViewMode: 'sky-high-admin',
      activePrincipal: ABAC_PRINCIPALS[0]!,
      versionSha: 'abc12345',
      cases: SYNTHETIC_INTAKE_CASES,
      auditLog: [],
      suiteSummary: '',
      networkProof: {
        status: 'verified',
        brokenUrl: '/assets/clinical-portal.js',
        brokenHttpStatus: '404 Not Found',
        liveUrl: '/hospital-north/assets/clinical-portal.js',
        liveHttpStatus: '200 OK',
        liveBytes: 14200,
        liveSha256: 'deadbeef12345678',
      },
      calcTenants: 4,
      calcSeats: 10,
    });
    assert.ok(portalHtml.indexOf('id="role-perspectives"') < portalHtml.indexOf('id="subpath-proof"'), '6-Role Deep Dive must be positioned at the top of <main>');
    assert.ok(portalHtml.indexOf('id="cost-model"') < portalHtml.indexOf('id="demo-glossary"'), 'Glossary panel must be positioned at the bottom of <main>');
  });
});
