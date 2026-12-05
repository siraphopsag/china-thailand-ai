/* Runs before first paint (served from same origin, CSP-safe): restore saved theme/language, else system preference. */
(function () {
  try {
    var theme = localStorage.getItem('cnth-theme')
    if (theme !== 'light' && theme !== 'dark') theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    document.documentElement.setAttribute('data-theme', theme)
    var accent = localStorage.getItem('cnth-accent')
    // ten colour sets (owner, 5 Dec 2026); a colour saved before then becomes the nearest new set; Royal Sapphire by default
    var old = { indigo: 'sapphire', forest: 'emerald', ocean: 'arctic', plum: 'amethyst', ember: 'copper' }
    if (old[accent]) accent = old[accent]
    if (!/^(emerald|coral|arctic|sapphire|gold|rose|lime|teal|amethyst|copper)$/.test(accent || '')) accent = 'sapphire'
    document.documentElement.setAttribute('data-accent', accent)
    // fewer effects (owner, Oct 2026): chosen in Settings, else on by itself for a low-end device (4 cores or fewer, or ≤ 4 GB),
    // or one judged earlier by src/lite.ts (budget graphics chip, or the page drew slowly — e.g. a Redmi 13C)
    var lite = localStorage.getItem('cnth-lite'), n = navigator.hardwareConcurrency, m = navigator.deviceMemory
    // iPhones and iPads report a capped core count: not counted (src/lite.ts judges them by how smoothly the page draws)
    var apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    if (lite === 'on' || (lite !== 'off' && ((!apple && ((n && n <= 4) || (m && m <= 4))) || localStorage.getItem('cnth-lite-auto') === 'on'))) document.documentElement.setAttribute('data-lite', '')
    var text = localStorage.getItem('cnth-text') // text size (owner, 27 Nov 2026)
    if (text === 'sm' || text === 'lg' || text === 'xl' || text === 'xxl') document.documentElement.setAttribute('data-text', text)
    var lang = localStorage.getItem('cnth-lang')
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang === 'en' ? 'en' : 'th'
  } catch (e) { document.documentElement.setAttribute('data-theme', 'light') }
})()
