/**
 * Public component surface for dashboard views.
 * Map components stay isolated in `components/maps.js` for lazy bundling.
 */

export { viewDeck } from "./deck.0c83dcc3.js";
export {
  MONTH_SHORT_ES,
  buildDeltaStats,
  createDataStore,
  deltaClass,
  distinctOptions,
  filterRows,
  fmtDec,
  fmtDeltaAbsPct,
  fmtDeltaEurPct,
  fmtEur,
  fmtInt,
  fmtPct,
  fmtPeriodFull,
  fmtSignedEur,
  fmtSignedInt,
  fmtSignedPct,
  fmtSignedPp,
  fmtSignedUnit,
  granularityMeta,
  groupBy,
  pct,
  round,
  safeDiv,
  stockLabel,
  sumBy,
  yoyDiff,
  yoyPct,
} from "./stats.7f12c366.js";
export {
  checkboxControl,
  filterBar,
  loadPeriodPayload,
  multiSelect,
  notice,
  portalHome,
  selectControl,
  yearPeriodControls,
} from "./ui.63b4a3c4.js";
export { kpiGrid, kpiMatrixView } from "./kpi.005a91d0.js";
export { barChart, rankedBarCard, rankedBarsStrip } from "./bars.0f59ff90.js";
export { lineChart } from "./lines.d4d37535.js";
export { createEvolutionPanel, createMultiSeriesEvolutionView } from "./lines-evolution.c8d17781.js";
export {
  histogramChart,
  pieChart,
  timelineChart,
  treemapChart,
} from "./distributions.5155fb1e.js";
export { nestedCirclesStrip } from "./nested-circles.d8629896.js";
export { pyramidChart } from "./pyramid.296f0da1.js";
export {
  calendarHeatmapCard,
  cardGrid,
  feedbackExplorer,
  rankedList,
  tableCard,
} from "./cards.9a3727db.js";
export {
  editorialGridView,
  editorialNoteBanner,
  editorialRow,
  editorialView,
  methodologySheetView,
} from "./observatorio-views.6fb5b569.js";
export {
  createRegionTreeControl,
  rankedMetricExplorerView,
  rankedSpotlightMatrixView,
  summaryPyramidView,
} from "./territorial-views.391b5792.js";
export { crossFilterMirrorView } from "./crossfilter-mirror.1e521fd5.js";
export { rankingMatrixExplorerView } from "./ranking-explorer.20cb3d4f.js";
