// Chart colours for the app's dark surface (#13161f), checked with the dataviz
// palette validator: lightness band, chroma, colour-blind separation and 3:1 contrast.

// Categorical: assigned to series in this order, never cycled.
export const SERIES_COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05'];

// Sequential blue (low -> high) for ordered values such as salary percentiles.
export const SEQUENTIAL_BLUE = ['#1b64be', '#338ced', '#84b9f3'];

// For marks that are not the focus.
export const MUTED_MARK = '#5b6272';

export const GRID_STROKE = '#2a2f3d';
export const AXIS_STROKE = '#9c9c9c';

export const tooltipStyle = {
  contentStyle: {
    backgroundColor: '#1b1f2a',
    border: '1px solid #2a2f3d',
    borderRadius: 8,
    color: '#efefef',
  },
  labelStyle: { color: '#efefef' },
  itemStyle: { color: '#efefef' },
};
