import type {
  AssetClassId,
  ChartViewMode,
  PnlFilterState,
  PnlSortKey,
  RegionId,
} from '#pnl/shared/types';

/** Callbacks coordinating filter, sort, chart-mode, and benchmark interactions with pnlApp. */
export interface PnlControlCallbacks {
  readonly onFilterChange: () => void;
  readonly onChartModeChange: (next: ChartViewMode) => void;
  readonly onRerunBenchmark: (scrollIntoView: boolean, triggerId: string) => void;
  readonly onFocusRestore: (selector: string) => void;
}

const parseRegionFilter = (raw: string | undefined): RegionId | 'ALL' => {
  switch (raw) {
    case 'Americas':
    case 'EMEA':
    case 'APAC':
      return raw;
    default:
      return 'ALL';
  }
};

const parseAssetFilter = (raw: string | undefined): AssetClassId | 'ALL' => {
  switch (raw) {
    case 'Rates':
    case 'FX':
    case 'Equities':
    case 'Credit':
      return raw;
    default:
      return 'ALL';
  }
};

const parseSortKey = (raw: string | undefined): PnlSortKey => {
  switch (raw) {
    case 'region':
    case 'assetClass':
    case 'desk':
    case 'minuteSlot':
    case 'notionalM':
    case 'pnlUsd':
    case 'forecastProb':
    case 'realized':
      return raw;
    default:
      return 'tickId';
  }
};

const parseChartMode = (raw: string | undefined): ChartViewMode => {
  if (raw === 'pnl' || raw === 'calibration') return raw;
  return 'split';
};

/** Wires region/asset/desk filters, grid sorting, live search, chart mode, and benchmark buttons. */
export const bindPnlControls = (rootEl: HTMLElement, filter: PnlFilterState, cb: PnlControlCallbacks): void => {
  rootEl.querySelectorAll<HTMLButtonElement>('[data-region-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      filter.region = parseRegionFilter(btn.dataset['regionTab']);
      filter.desk = 'ALL';
      cb.onFilterChange();
    });
  });

  rootEl.querySelectorAll<HTMLButtonElement>('[data-asset-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      filter.assetClass = parseAssetFilter(btn.dataset['assetTab']);
      filter.desk = 'ALL';
      cb.onFilterChange();
    });
  });

  rootEl.querySelectorAll<HTMLButtonElement>('[data-desk-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const picked = btn.dataset['deskPick'] || 'ALL';
      filter.desk = filter.desk === picked ? 'ALL' : picked;
      cb.onFilterChange();
    });
  });

  rootEl.querySelectorAll<HTMLButtonElement>('[data-sort-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = parseSortKey(btn.dataset['sortKey']);
      filter.sortDir = filter.sortKey === key && filter.sortDir === 'asc' ? 'desc' : 'asc';
      filter.sortKey = key;
      cb.onFilterChange();
    });
  });

  rootEl.querySelectorAll<HTMLButtonElement>('[data-chart-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cb.onChartModeChange(parseChartMode(btn.dataset['chartMode']));
    });
  });

  rootEl.querySelector<HTMLInputElement>('#pnl-search')?.addEventListener('input', (e) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    filter.searchQuery = e.target.value;
    cb.onFocusRestore('#pnl-search');
    cb.onFilterChange();
  });

  rootEl.querySelector('#btn-reset-filters')?.addEventListener('click', () => {
    filter.region = 'ALL';
    filter.assetClass = 'ALL';
    filter.desk = 'ALL';
    filter.searchQuery = '';
    cb.onFilterChange();
  });

  rootEl.querySelector('#btn-run-benchmark')?.addEventListener('click', () => cb.onRerunBenchmark(false, 'btn-run-benchmark'));
  rootEl.querySelector('#btn-hero-benchmark')?.addEventListener('click', () => cb.onRerunBenchmark(true, 'btn-hero-benchmark'));
};
