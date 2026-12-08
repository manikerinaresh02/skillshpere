// Chart colours for the app's graphite surface (#19191b), checked with the dataviz
// palette validator: lightness band, chroma, colour-blind separation and contrast.

// Categorical: assigned to series in this order, never cycled. Coral leads so the
// series that matters most wears the product's single accent.
export const SERIES_COLORS = ['#e5736a', '#3d8fe0', '#2fa889', '#c08a1c'];

// Sequential coral (low -> high) for ordered values such as salary percentiles.
export const SEQUENTIAL_BLUE = ['#9b4a45', '#d8655d', '#f0a49c'];

// For marks that are not the focus.
export const MUTED_MARK = '#55555c';

export const GRID_STROKE = '#26262a';
export const AXIS_STROKE = '#8e8e95';

export const tooltipStyle = {
  contentStyle: {
    backgroundColor: '#19191b',
    border: '1px solid #2a2a2e',
    borderRadius: 8,
    color: '#ededed',
  },
  labelStyle: { color: '#ededed' },
  itemStyle: { color: '#ededed' },
};
