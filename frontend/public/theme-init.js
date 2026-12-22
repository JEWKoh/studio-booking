// Applies the saved theme before first paint (NF-DM-02, DECISIONS.md D-24). Loaded synchronously from <head>.
// Only "light" and "dark" are accepted; anything else, including a missing or blocked storage, leaves the theme on System.
(function () {
  try {
    var saved = localStorage.getItem('kc.theme');
    if (saved === 'light' || saved === 'dark') {
      var root = document.documentElement;
      root.dataset.theme = saved;
      root.style.colorScheme = saved;
    }
  } catch (e) {
    /* storage blocked: keep System */
  }
})();
