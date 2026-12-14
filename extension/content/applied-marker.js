// Marks job cards whose company already has a folder in the ResumeIQ save location, i.e. the
// user generated a resume for that company before. Each site script is listed after this file
// in manifest.json and calls
//
//   resumeiqApplied.watch({ findCards, companyOf, markBefore, markStyle })
//
// `findCards()` returns the job cards in the list, `companyOf(card)` the card's company name,
// and, optionally, `markBefore(card)` an element the mark goes right before, inline. Without it
// (or when it returns null) the mark is a badge pinned to the card's top left corner. Cards
// whose company matches get a red burning skull icon. `markStyle` is extra CSS for the inline mark.
//
// The folder names come from chrome.storage.local (kept by the side panel and background
// worker, see lib/downloadFolder.js). Names are compared loosely: case, punctuation, "&"/"and"
// and trailing legal suffixes like "Inc." or "LLC" are ignored, so "Acme, Inc." matches an "Acme" folder.
//
// Marks show only while the user is signed in to ResumeIQ, like the capture button.
var resumeiqApplied = (() => {
  const MARKER_ATTR = 'data-resumeiq-applied'
  const COMPANY_FOLDERS_KEY = 'companyFolders'

  // "Burning skull" by game-icons.net (CC BY 3.0, http://game-icons.net/),
  // via https://www.svgrepo.com/svg/320065/burning-skull/. Filled red so it stands out.
  const MARK_ICON = `
    <svg viewBox="0 0 512 512" width="30" height="30" fill="#FF2121" aria-hidden="true" focusable="false" style="display:block">
      <path d="M268.725 389.28l3.74 28.7h-30.89l3.74-28.7a11.705 11.705 0 1 1 23.41 0zm33.84-71.83a29.5 29.5 0 1 0 29.5 29.5 29.5 29.5 0 0 0-29.51-29.5zm-94.4 0a29.5 29.5 0 1 0 29.5 29.5 29.5 29.5 0 0 0-29.51-29.5zm245.71-62c0 98.2-48.22 182.68-117.39 220.24-46 28.26-112.77 28.26-156.19 2.5-71.72-36.21-122.17-122.29-122.17-222.73 0-78.16 30.54-147.63 77.89-191.67 0 0-42.08 82.86 9.1 135-11.67-173.77 169.28-63 118-184 151.79 83.33 9.14 105 84.1 148.21 0 0 66.21 47 36.4-91.73 42.95 43.99 70.25 110.3 70.25 184.19zm-68.54 29.87c-2.45-65.49-54.88-119.59-120.26-124.07-3.06-.21-6.15-.31-9.16-.31a129.4 129.4 0 0 0-129.43 129.35 132.15 132.15 0 0 0 24.51 76v25a35 35 0 0 0 34.74 34.69h6.26v16.61a34.66 34.66 0 0 0 34.71 34.39h61.78a34.48 34.48 0 0 0 34.51-34.39v-16.61h5.38a34.89 34.89 0 0 0 34.62-34.75v-28a129.32 129.32 0 0 0 22.33-77.9z"/>
    </svg>`

  // Words that don't tell companies apart ("Acme Inc" vs "Acme").
  const LEGAL_SUFFIXES = new Set([
    'inc', 'incorporated', 'llc', 'ltd', 'limited', 'corp', 'corporation', 'co', 'plc', 'gmbh', 'lp', 'llp',
  ])

  // "Acme, Inc." -> "acme"; "Warehouse & Distribution" -> "warehouseanddistribution".
  function companyKey(name) {
    const words = (name ?? '')
      .normalize('NFKD')
      .replace(/\p{M}/gu, '') // accents
      .toLowerCase()
      .replace(/\b[a-z](?:\.[a-z])+\b/g, (initials) => initials.replaceAll('.', '')) // "l.l.c" -> "llc"
      .replace(/&/g, ' and ')
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean)
    // Only at the end of the name ("Co Star" isn't "Star"), and never the whole name.
    while (words.length > 1 && LEGAL_SUFFIXES.has(words.at(-1))) words.pop()
    return words.join('')
  }

  // The first text inside `el`. Other extensions add badges ("Applied · Dec 2") inside the
  // company link, so its whole text isn't just the name.
  function firstTextOf(el) {
    if (!el) return ''
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const text = walker.currentNode.data.trim()
      if (text) return text
    }
    return ''
  }

  function watch({ findCards, companyOf, markBefore = () => null, markStyle = '' }) {
    let folderKeys = new Set()
    // Unknown until the background worker answers, so no marks until then.
    let signedIn = false

    function makeMarker(company, inline) {
      const marker = document.createElement('span')
      marker.setAttribute(MARKER_ATTR, '')
      marker.setAttribute('role', 'img')
      marker.setAttribute('aria-label', 'Resume already generated')
      marker.title = `ResumeIQ: resume already generated for ${company}`
      marker.style.cssText = inline
        ? `display:inline-flex;align-items:center;vertical-align:middle;line-height:0;flex:none;${markStyle}`
        : // Pinned to the card's top left corner, above the card's own content and overlay button.
          'position:absolute;top:12px;left:16px;z-index:2;display:flex;line-height:0;pointer-events:auto;'
      marker.innerHTML = MARK_ICON
      return marker
    }

    // Idempotent: adds missing markers and removes markers whose card no
    // longer matches (the site reuses card elements when the list changes).
    function update() {
      const wanted = new Set()
      for (const card of signedIn ? findCards() : []) {
        const company = (companyOf(card) || '').trim()
        const key = companyKey(company)
        if (!key || !folderKeys.has(key)) continue
        let marker = card.querySelector(`[${MARKER_ATTR}]`)
        const anchor = markBefore(card)
        const placed = anchor ? marker?.nextElementSibling === anchor : marker?.parentElement === card
        if (!marker || marker.dataset.company !== key || !placed) {
          marker?.remove()
          marker = makeMarker(company, Boolean(anchor))
          marker.dataset.company = key
          if (anchor) {
            anchor.before(marker)
          } else {
            // The badge is positioned against the card.
            if (getComputedStyle(card).position === 'static') card.style.position = 'relative'
            card.append(marker)
          }
        }
        wanted.add(marker)
      }
      for (const marker of document.querySelectorAll(`[${MARKER_ATTR}]`)) {
        if (!wanted.has(marker)) marker.remove()
      }
    }

    let scheduled = false
    function schedule() {
      if (scheduled) return
      scheduled = true
      requestAnimationFrame(() => {
        scheduled = false
        update()
      })
    }
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true })

    function setFolders(names) {
      folderKeys = new Set((names ?? []).map(companyKey).filter(Boolean))
      schedule()
    }

    async function loadSignedIn() {
      try {
        const state = await chrome.runtime.sendMessage({ type: 'resumeiq:get-capture-state' })
        signedIn = Boolean(state?.signedIn)
      } catch {
        // Extension reloaded or service worker unavailable: keep what we had.
      }
      schedule()
    }

    // Mark from the cached list right away, then ask the background worker: it re-reads the
    // save folder when it can, so folders made or deleted outside ResumeIQ show up too.
    async function load() {
      loadSignedIn()
      try {
        const stored = await chrome.storage.local.get(COMPANY_FOLDERS_KEY)
        if (stored[COMPANY_FOLDERS_KEY]) setFolders(stored[COMPANY_FOLDERS_KEY])
        const names = await chrome.runtime.sendMessage({ type: 'resumeiq:get-company-folders' })
        if (names) setFolders(names)
      } catch {
        // Extension reloaded or service worker unavailable: keep what we had.
      }
    }

    // A resume saved from the side panel updates the list right away.
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes[COMPANY_FOLDERS_KEY]) setFolders(changes[COMPANY_FOLDERS_KEY].newValue)
    })
    // The background worker says when the user signs in or out anywhere.
    chrome.runtime.onMessage.addListener((message) => {
      if (message?.type === 'resumeiq:session-changed') loadSignedIn()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') load()
    })
    load()
  }

  return { watch, firstTextOf }
})()
