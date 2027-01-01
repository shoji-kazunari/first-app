/* 名前空間と、部品どうしをつなぐ連絡網。どの部品も相手を直接呼ばず、ここを通す。 */
(function () {
  'use strict';
  const LG = (window.LiveGame = { games: {}, sources: {} });
  LG.createBus = function () {
    const map = {};
    return {
      on(type, fn) { (map[type] = map[type] || []).push(fn); },
      emit(type, data) { (map[type] || []).forEach((fn) => fn(data || {})); },
    };
  };
})();
