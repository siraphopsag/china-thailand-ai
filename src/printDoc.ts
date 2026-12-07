// Saving a page as a PDF without any library or upload (owner, 7 Dec 2026: "the contract can be signed, but I have not seen it
// save as a PDF"; "the report should print in another language and save as a PDF"). The page is opened on its own and the
// browser's print window is shown, where "Save as PDF" is one of the printers. If the browser blocks the new window, the page is
// printed from a hidden frame instead. Apps' own browsers (LINE, WeChat, Facebook, Instagram, Android web views) often have no
// print window, so the page says to open the site in Chrome or Safari.

/** the in-app browsers of chat and social apps, where printing and saving files often do not work */
export const inAppBrowser = (ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent) =>
  /\bLine\/|MicroMessenger|FBAN|FBAV|Instagram|; wv\)/i.test(ua)

/** opens the page and the print window; returns how it was opened */
export function printHtml(html: string): 'window' | 'frame' {
  const w = window.open('', '_blank')
  if (w) {
    w.document.write(html); w.document.close(); w.focus()
    setTimeout(() => w.print(), 300)
    return 'window'
  }
  const f = document.createElement('iframe')
  f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(f)
  const d = f.contentDocument
  if (d) { d.open(); d.write(html); d.close() }
  setTimeout(() => { f.contentWindow?.focus(); f.contentWindow?.print(); setTimeout(() => f.remove(), 60_000) }, 300)
  return 'frame'
}

/** a contract not yet checked can still be saved, marked as a draft on every page (a copy for advice or as evidence) */
export function markDraft(html: string, label: string): string {
  const esc = label.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c)
  const css = '<style>.call-draft{border:2px solid #b91c1c;color:#b91c1c;font-weight:700;padding:8px 12px;margin:0 0 16px;border-radius:6px}'
    + '.call-draft-wm{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:9}'
    + '.call-draft-wm span{transform:rotate(-30deg);font-size:96px;font-weight:800;color:rgba(185,28,28,.12);white-space:nowrap}</style>'
  return html.replace('</head>', `${css}</head>`).replace('<body>', `<body><div class="call-draft-wm" aria-hidden="true"><span>DRAFT · ร่าง · 草稿</span></div><p class="call-draft">${esc}</p>`)
}
