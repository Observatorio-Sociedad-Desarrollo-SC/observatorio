/**
 * Public component surface for dashboard views.
 * Map components stay isolated in `components/maps.js` for lazy bundling.
 */

export { viewDeck } from "./deck.2a36b192.js";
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
  sumBy,
  yoyDiff,
  yoyPct,
} from "./stats.26cf804d.js";
export {
  checkboxControl,
  filterBar,
  loadPeriodPayload,
  multiSelect,
  notice,
  portalHome,
  selectControl,
  yearPeriodControls,
} from "./ui.0c03e468.js";
export { kpiGrid, kpiMatrixView } from "./kpi.5c02f6c5.js";
export { barChart, rankedBarCard, rankedBarsStrip } from "./bars.99dc83e0.js";
export { lineChart } from "./lines.525d4cc7.js";
export { createEvolutionPanel, createMultiSeriesEvolutionView } from "./lines-evolution.6919eb32.js";
export {
  histogramChart,
  pieChart,
  timelineChart,
  treemapChart,
} from "./distributions.56059407.js";
export { nestedCirclesStrip } from "./nested-circles.6f656f3e.js";
export { pyramidChart } from "./pyramid.a8a5251c.js";
export {
  calendarHeatmapCard,
  cardGrid,
  feedbackExplorer,
  rankedList,
  tableCard,
} from "./cards.42a7d3e6.js";
export {
  editorialGridView,
  editorialNoteBanner,
  editorialRow,
  editorialView,
  methodologySheetView,
} from "./observatorio-views.e35ed253.js";
export {
  createRegionTreeControl,
  rankedMetricExplorerView,
  rankedSpotlightMatrixView,
  summaryPyramidView,
} from "./territorial-views.cb6b3e88.js";
export { crossFilterMirrorView } from "./crossfilter-mirror.b8ede3cf.js";
export { rankingMatrixExplorerView } from "./ranking-explorer.24513b86.js";
