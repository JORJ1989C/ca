/* Casio-style and HP-style variants of the EOS engines: variables A–F, x, y, M
   with M+ / M−, CALC (asks for each variable, then evaluates) and SOLVE. */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const { Eos } = isNode ? require('./engine-eos.js') : root;
  const { Mv } = isNode ? require('./engine-mv.js') : root;
  const { Pro } = isNode ? require('./engine-pro.js') : root;
  class CasioPro extends Pro { static VARS = ['A', 'B', 'C', 'D', 'E', 'F', 'x', 'y', 'M']; }
  class CasioMv extends Mv { static VARS = ['A', 'B', 'C', 'D', 'E', 'F', 'x', 'y', 'M']; }
  class CasioEos extends Eos { static VARS = ['A', 'B', 'C', 'D', 'E', 'F', 'x', 'y', 'M']; }
  const api = { CasioPro, CasioMv, CasioEos };
  if (isNode) module.exports = api; else Object.assign(root, api);
})(typeof self !== 'undefined' ? self : this);
