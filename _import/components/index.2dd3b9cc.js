/**
 * Public component surface for dashboard views.
 * Map components stay isolated in `components/maps.js` for lazy bundling.
 */

export { viewDeck } from "./deck.8778a9a3.js";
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
} from "./ui.8856e4b7.js";
export { kpiGrid, kpiMatrixView } from "./kpi.e80a5294.js";
export { barChart, rankedBarCard, rankedBarsStrip } from "./bars.43674417.js";
export { lineChart } from "./lines.fc9cb464.js";
export { createEvolutionPanel, createMultiSeriesEvolutionView } from "./lines-evolution.359353fa.js";
export {
  histogramChart,
  pieChart,
  timelineChart,
  treemapChart,
} from "./distributions.17ee5c02.js";
export { nestedCirclesStrip } from "./nested-circles.20e1d223.js";
export { demographicPyramidBlock, pyramidChart } from "./pyramid.903e7e61.js";
export {
  calendarHeatmapCard,
  cardGrid,
  feedbackExplorer,
  rankedList,
  tableCard,
} from "./cards.852daa28.js";
export {
  editorialGridView,
  editorialNoteBanner,
  editorialRow,
  editorialView,
  methodologySheetView,
} from "./observatorio-views.1298e3f7.js";
export {
  createRegionTreeControl,
  rankedMetricExplorerView,
  rankedSpotlightMatrixView,
} from "./territorial-views.5ef1058e.js";
export { crossFilterMirrorView } from "./crossfilter-mirror.e8c8a5eb.js";
export { rankingMatrixExplorerView } from "./ranking-explorer.89969ef1.js";
