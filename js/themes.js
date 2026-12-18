/* Styles. "Museum" is the house style. The others adapt the documented palettes
   of film styles in Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar, docs under
   CC BY-NC 4.0). Each theme restyles the museum; with "Match style" on it also
   reskins the calculators. */
(function (root) {
  const T = [
    { id: 'museum', name: 'Museum (house style)', from: null,
      font: "'Archivo', system-ui, sans-serif", fontUrl: 'Archivo:wght@400;600;800',
      light: { bg: '#e9e6df', panel: '#f7f5f0', ink: '#16171a', muted: '#5d5f66', accent: '#2346d8', line: '#cfcac0', wall: '#d9d4ca' },
      dark: { bg: '#141518', panel: '#1d1f24', ink: '#eeece7', muted: '#a2a3a8', accent: '#7f97ff', line: '#30333a', wall: '#0e0f11' } },
    { id: 'blueprint', name: 'Blueprint', from: 'blueprint',
      font: "'Archivo Narrow', system-ui, sans-serif", fontUrl: 'Archivo+Narrow:wght@400;600;700',
      both: { bg: '#1f468c', panel: '#18336B', ink: '#E7F0F9', muted: '#a9c1e6', accent: '#C23B2E', line: '#4a72b8', wall: '#0D1116' },
      dev: { body: '#1d3f80', edge: '#0f2450', key: '#18336B', keyInk: '#E7F0F9', fn: '#2A58A6', fnInk: '#E7F0F9', op: '#E7F0F9', opInk: '#18336B', eq: '#C23B2E', eqInk: '#fff', lcd: '#cfe0f3', lcdInk: '#0f2450', line: '#E7F0F9' } },
    { id: 'ascii-crt', name: 'Amber terminal', from: 'ascii-crt',
      font: "'VT323', ui-monospace, monospace", fontUrl: 'VT323', size: '20px',
      both: { bg: '#0b0906', panel: '#14100a', ink: '#FFB000', muted: '#b07a10', accent: '#BFE4FF', line: '#3a2a08', wall: '#050403' },
      dev: { body: '#171109', edge: '#000', key: '#1f170a', keyInk: '#FFB000', fn: '#2a1f0c', fnInk: '#FFB000', op: '#3a2a08', opInk: '#FFCF5a', eq: '#BFE4FF', eqInk: '#0b0906', lcd: '#120c04', lcdInk: '#FFB000', line: '#FFB000' } },
    { id: 'one-bit-dither', name: 'One-bit', from: 'one-bit-dither',
      font: "'Space Mono', ui-monospace, monospace", fontUrl: 'Space+Mono:wght@400;700',
      both: { bg: '#E9E6D6', panel: '#f3f1e6', ink: '#16161A', muted: '#4a4a4f', accent: '#16161A', line: '#16161A', wall: '#d6d2bf' },
      dev: { body: '#E9E6D6', edge: '#16161A', key: '#E9E6D6', keyInk: '#16161A', fn: '#d6d2bf', fnInk: '#16161A', op: '#16161A', opInk: '#E9E6D6', eq: '#16161A', eqInk: '#E9E6D6', lcd: '#E9E6D6', lcdInk: '#16161A', line: '#16161A' } },
    { id: 'art-deco', name: 'Art Deco', from: 'art-deco',
      font: "'Josefin Sans', system-ui, sans-serif", fontUrl: 'Josefin+Sans:wght@400;600;700',
      both: { bg: '#0d0b09', panel: '#17130e', ink: '#F2E8D5', muted: '#c9b58a', accent: '#C9A24B', line: '#6F5220', wall: '#060504' },
      dev: { body: '#1a1510', edge: '#6F5220', key: '#2a221a', keyInk: '#F3D98B', fn: '#1D6B57', fnInk: '#F2E8D5', op: '#C9A24B', opInk: '#0d0b09', eq: '#8E1B2E', eqInk: '#F2E8D5', lcd: '#e7dcc0', lcdInk: '#2a1d08', line: '#C9A24B' } },
    { id: 'bauhaus-shapes', name: 'Bauhaus', from: 'bauhaus-shapes',
      font: "'Jost', system-ui, sans-serif", fontUrl: 'Jost:wght@400;600;800',
      both: { bg: '#F8F7F3', panel: '#ffffff', ink: '#161C3A', muted: '#4b5170', accent: '#2138C8', line: '#D5DCEE', wall: '#D5DCEE' },
      dev: { body: '#2138C8', edge: '#161C3A', key: '#F8F7F3', keyInk: '#161C3A', fn: '#F4E04D', fnInk: '#161C3A', op: '#0E9F7A', opInk: '#fff', eq: '#161C3A', eqInk: '#F4E04D', lcd: '#D5DCEE', lcdInk: '#161C3A', line: '#F8F7F3' } },
    { id: 'risograph', name: 'Risograph', from: 'risograph',
      font: "'Space Grotesk', system-ui, sans-serif", fontUrl: 'Space+Grotesk:wght@400;600;700',
      both: { bg: '#F6F1E6', panel: '#fffaf0', ink: '#1c2340', muted: '#4f5670', accent: '#FF48B0', line: '#c9d9ea', wall: '#e9e1cf' },
      dev: { body: '#0078BF', edge: '#00507f', key: '#F6F1E6', keyInk: '#0078BF', fn: '#FFE800', fnInk: '#1c2340', op: '#FF48B0', opInk: '#fff', eq: '#1c2340', eqInk: '#FFE800', lcd: '#f3ead2', lcdInk: '#003d61', line: '#F6F1E6' } },
    { id: 'chalkboard', name: 'Chalkboard', from: 'chalkboard',
      font: "'Patrick Hand', system-ui, sans-serif", fontUrl: 'Patrick+Hand', size: '18px',
      both: { bg: '#0f1c15', panel: '#15261d', ink: '#f2f1ea', muted: '#b9c2b8', accent: '#f0a050', line: '#2d4337', wall: '#0a130e' },
      dev: { body: '#1b2f24', edge: '#7a5a34', key: '#24392d', keyInk: '#f2f1ea', fn: '#2d4337', fnInk: '#fff6c0', op: '#3a5544', opInk: '#f0a050', eq: '#f0a050', eqInk: '#0f1c15', lcd: '#203428', lcdInk: '#f2f1ea', line: '#f2f1ea' } },
    { id: 'neon-tubes', name: 'Neon sign', from: 'neon-tubes',
      font: "'Archivo', system-ui, sans-serif", fontUrl: 'Archivo:wght@400;600;800',
      both: { bg: '#0a1626', panel: '#0f1f35', ink: '#eaf6ff', muted: '#8fb1cf', accent: '#ff4fa3', line: '#1f3757', wall: '#060e19' },
      dev: { body: '#0f1f35', edge: '#7fd4ff', key: '#13263f', keyInk: '#7fd4ff', fn: '#13263f', fnInk: '#ffe36b', op: '#13263f', opInk: '#ff4fa3', eq: '#ff4fa3', eqInk: '#0a1626', lcd: '#081220', lcdInk: '#7fd4ff', line: '#7fd4ff', glow: 1 } },
    { id: 'swiss-motion', name: 'Swiss grid', from: 'swiss-motion',
      font: "'Archivo', system-ui, sans-serif", fontUrl: 'Archivo:wght@400;600;800',
      both: { bg: '#EAE9E5', panel: '#ffffff', ink: '#111111', muted: '#55554f', accent: '#E30613', line: '#CFCEC9', wall: '#E2E1DC' },
      dev: { body: '#ffffff', edge: '#111111', key: '#EAE9E5', keyInk: '#111111', fn: '#CFCEC9', fnInk: '#111111', op: '#111111', opInk: '#ffffff', eq: '#E30613', eqInk: '#ffffff', lcd: '#EAE9E5', lcdInk: '#111111', line: '#111111' } },
    { id: 'instruction-manual', name: 'Instruction manual', from: 'instruction-manual',
      font: "'Inter', system-ui, sans-serif", fontUrl: 'Inter:wght@400;600;800',
      both: { bg: '#F4F1EA', panel: '#ffffff', ink: '#1E1D1B', muted: '#5b5953', accent: '#2C66AC', line: '#E4E0D6', wall: '#E4E0D6' },
      dev: { body: '#F1EEE7', edge: '#1E1D1B', key: '#ffffff', keyInk: '#1E1D1B', fn: '#F2C200', fnInk: '#1E1D1B', op: '#2C66AC', opInk: '#ffffff', eq: '#D23A2E', eqInk: '#ffffff', lcd: '#e8ecd8', lcdInk: '#1E1D1B', line: '#1E1D1B' } }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = T; else root.THEMES = T;
})(typeof self !== 'undefined' ? self : this);
