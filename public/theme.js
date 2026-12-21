// Runs before anything is drawn, so a dark page never flashes white.
// Choice: 'light', 'dark', or nothing for automatic.
;(function () {
  var root = document.documentElement
  var dark = matchMedia('(prefers-color-scheme: dark)')
  function choice() {
    try {
      return localStorage.getItem('theme')
    } catch (e) {
      return window.__theme || null
    }
  }
  function apply() {
    var c = choice()
    // A viewer that shows this page may set data-theme. Automatic follows it first, then the device.
    var mode = c || root.getAttribute('data-theme') || (dark.matches ? 'dark' : 'light')
    root.setAttribute('data-mode', mode === 'dark' ? 'dark' : 'light')
    var meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.content = mode === 'dark' ? '#152036' : '#f3f5f8'
  }
  window.applyTheme = apply
  apply()
  dark.addEventListener('change', apply)
  addEventListener('storage', apply)
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['data-theme'] })
})()
