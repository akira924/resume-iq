// The ResumeIQ capture button shared by the job site content scripts. Each site script is
// listed after this file in manifest.json and calls
//
//   resumeiqCapture.mount({ findJob, captureJob })
//
// `findJob()` returns the open job's element, or null (the button hides). `captureJob()` returns
// the text to copy, or throws an Error whose message is shown next to the button.
//
// The button is a round binoculars button at the bottom left of the page, in the accent color of
// the user's resume theme. It shows only while the user is signed in to ResumeIQ and a job is
// open. After a copy, the binoculars fade out and a check mark fades in, then back.
//
// The copy hotkey (see hotkeys.js) does the same as a click, while the button shows.
//
// It lives directly under <html> with position: fixed, so the site's re-renders can't remove it.
// Content scripts of one extension share a global scope per frame, which is how the site scripts
// reach `resumeiqCapture`.
var resumeiqCapture = (() => {
  const HOST_ID = 'resumeiq-capture'

  // Binoculars, filled with the accent color and sized to sit inside the ring.
  const BINOCULARS_ICON = `
    <svg viewBox="0 0 122.88 78.5" width="30" height="19" fill="currentColor" aria-hidden="true">
      <path fill-rule="evenodd" clip-rule="evenodd" d="M50.57,17.2C40.73,10.31,31,8.79,20.94,11.42c2.2-5.29,5.51-8.76,9.4-10.39c5.51-2.31,14.53-0.67,18.08,4.27 C50.24,7.82,51.15,11.56,50.57,17.2L50.57,17.2z M83.52,55.32c-0.27-1.12,0.43-2.24,1.55-2.51c1.12-0.27,2.24,0.43,2.51,1.55 c0.54,2.27,1.47,4.03,2.71,5.3c1.27,1.29,2.9,2.12,4.84,2.5c1.13,0.22,1.86,1.31,1.64,2.44c-0.22,1.13-1.31,1.86-2.44,1.64 c-2.76-0.55-5.13-1.76-7-3.67C85.54,60.75,84.24,58.35,83.52,55.32L83.52,55.32z M13.54,55.32c-0.27-1.12,0.43-2.24,1.55-2.51 c1.12-0.27,2.24,0.43,2.51,1.55c0.54,2.27,1.47,4.03,2.71,5.3c1.27,1.29,2.9,2.12,4.84,2.5c1.13,0.22,1.86,1.31,1.64,2.44 c-0.22,1.13-1.31,1.86-2.44,1.64c-2.76-0.55-5.13-1.76-7-3.67C15.56,60.75,14.26,58.35,13.54,55.32L13.54,55.32z M61.3,47.71 c2.8,0,5.07,2.21,5.07,4.93c0,2.72-2.27,4.93-5.07,4.93c-2.8,0-5.07-2.21-5.07-4.93C56.23,49.92,58.5,47.71,61.3,47.71L61.3,47.71z M26.66,34.57c10,0,18.11,7.88,18.11,17.61c0,9.72-8.11,17.61-18.11,17.61c-10,0-18.11-7.88-18.11-17.61 C8.55,42.45,16.65,34.57,26.66,34.57L26.66,34.57z M96.64,34.57c10,0,18.11,7.88,18.11,17.61c0,9.72-8.11,17.61-18.11,17.61 c-10,0-18.11-7.88-18.11-17.61C78.53,42.45,86.63,34.57,96.64,34.57L96.64,34.57z M72.31,17.2c9.84-6.89,19.57-8.41,29.62-5.78 c-2.2-5.29-5.51-8.76-9.4-10.39C87.02-1.28,78,0.36,74.46,5.3C72.64,7.82,71.73,11.56,72.31,17.2L72.31,17.2z M107.57,17.4 c-3.42-3.52-8.96-5.11-16.63-4.77c-8.69,0.43-17.87,4.06-20.82,12.29c-2.47-5.42-14.89-5.42-17.35,0 c-2.95-8.23-12.13-11.87-20.82-12.29c-7.67-0.34-13.2,1.26-16.63,4.77C10.5,23.86,0.96,40.74,0.16,48.99 C-3.1,82.47,44.92,90.87,52.62,56.3c4.37,7.75,13.27,7.75,17.64,0c7.7,34.58,55.72,26.17,52.46-7.31 C121.92,40.74,112.38,23.86,107.57,17.4L107.57,17.4z"/>
    </svg>`

  // Rounded check mark, filled with the accent color: shown briefly after a successful copy.
  // Source: https://www.svgrepo.com/svg/20220/rounded-check-mark/ (SVG Repo License,
  // https://www.svgrepo.com/page/licensing/).
  const CHECK_ICON = `
    <svg viewBox="0 0 196.407 196.407" width="22" height="22" fill="currentColor" aria-hidden="true">
      <path d="M56.084,189.137c-1.735,0.897-3.807,1.012-5.891-1.071L2.651,139.517 c-4.204-4.291-3.225-9.943,1.648-13.462c6.228-4.498,14.555-11.83,21.582-22.55c3.291-5.026,7.995-5.363,11.248-0.315 l11.727,18.205c3.258,5.053,7.006,11.389,9.018,10.677c0.816-0.288,1.806-0.995,2.986-2.393L156.169,9.877 c3.742-4.699,9.023-4.194,11.803,1.131l27.054,51.894c2.779,5.325,1.235,12.695-3.448,16.459L69.1,177.786 C64.422,181.55,59.272,187.5,56.084,189.137z"/>
    </svg>`

  // How long the check stays fully visible, and the fade time (keep in sync with the CSS).
  const CHECK_HOLD_MS = 1200
  const FADE_MS = 300

  const isVisible = (el) => el.getClientRects().length > 0

  // The text as it reads on screen (line breaks between paragraphs and list items), or the raw
  // text when the element isn't rendered.
  const textOf = (el) => (el ? (el.innerText || el.textContent || '').trim() : '')

  // The element's text on a single line.
  const oneLine = (el) => textOf(el).replace(/\s+/g, ' ')

  // Drop whitespace-only lines (sites pad with &nbsp; paragraphs) and keep at most one blank line
  // in a row.
  const tidy = (text) =>
    text
      .split('\n')
      .map((line) => (line.trim() ? line : ''))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()

  // The first match for `selector` that's on screen, or null.
  const findVisible = (selector, root = document) =>
    [...root.querySelectorAll(selector)].find(isVisible) ?? null

  // The nearest visible match for `selector` around `el`, or null. Keeps the title and details
  // to the same job as the description when a page shows several.
  function findNear(el, selector) {
    for (let parent = el.parentElement; parent; parent = parent.parentElement) {
      const match = findVisible(selector, parent)
      if (match) return match
    }
    return null
  }

  function mount({ findJob, captureJob }) {
    if (document.getElementById(HOST_ID)) return

    // ---- Button ----

    const host = document.createElement('div')
    host.id = HOST_ID
    host.hidden = true
    const root = host.attachShadow({ mode: 'open' })
    root.innerHTML = `
      <style>
        :host {
          --accent: #1f3a68;
          position: fixed;
          left: 20px;
          bottom: 20px;
          z-index: 2147483000;
        }
        :host([hidden]) {
          display: none;
        }
        .wrap {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          position: relative;
          width: 48px;
          height: 48px;
          padding: 0;
          border: 3.5px solid var(--accent);
          border-radius: 50%;
          background: #fff;
          color: var(--accent);
          box-shadow: 0 2px 8px rgb(0 0 0 / 0.18);
          cursor: pointer;
          transition: background-color 0.15s, transform 0.1s;
        }
        button:hover {
          background: color-mix(in srgb, var(--accent) 10%, #fff);
        }
        button:active {
          transform: translateY(1px);
        }
        /* The two icons sit on top of each other and crossfade (opacity only, no scaling). */
        .icon {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: opacity ${FADE_MS}ms ease-in-out;
        }
        .icon.done,
        button.copied .icon.idle {
          opacity: 0;
        }
        button.copied .icon.done {
          opacity: 1;
        }
        button:focus-visible {
          outline: 2px solid var(--accent);
          outline-offset: 3px;
        }
        /* Error message next to the button. */
        .status {
          padding: 6px 10px;
          border-radius: 6px;
          background: #fff;
          box-shadow: 0 2px 8px rgb(0 0 0 / 0.18);
          font: 500 12px/1.3 system-ui, 'Segoe UI', Roboto, sans-serif;
          color: #b42318;
          white-space: nowrap;
        }
        .status:empty {
          display: none;
        }
      </style>
      <div class="wrap">
        <button type="button" aria-label="Copy job description" title="Copy job description (ResumeIQ)">
          <span class="icon idle">${BINOCULARS_ICON}</span>
          <span class="icon done">${CHECK_ICON}</span>
        </button>
        <span class="status" role="status" aria-live="polite"></span>
      </div>
    `

    const button = root.querySelector('button')
    const statusEl = root.querySelector('.status')

    // Errors only: a successful copy is shown by the icon, not text.
    let errorTimer = 0
    function showError(text) {
      clearTimeout(errorTimer)
      statusEl.textContent = text
      errorTimer = setTimeout(() => (statusEl.textContent = ''), 4000)
    }

    // Fade the binoculars out and the check mark in, hold, then fade back.
    let copiedTimer = 0
    function showCopied() {
      clearTimeout(copiedTimer)
      button.classList.add('copied')
      copiedTimer = setTimeout(() => button.classList.remove('copied'), FADE_MS + CHECK_HOLD_MS)
    }

    async function copyJob() {
      try {
        await writeClipboard(captureJob())
        statusEl.textContent = ''
        showCopied()
      } catch (err) {
        console.error('[ResumeIQ] capture failed', err)
        showError(err.message || 'Something went wrong.')
      }
    }

    button.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      copyJob()
    })

    resumeiqHotkeys.on('copyJob', () => {
      if (host.hidden) return false
      copyJob()
    })
    resumeiqHotkeys.onChange(({ copyJob: hotkey }) => {
      button.title = `Copy job description (ResumeIQ, ${hotkey})`
    })

    // The hotkey pressed in the side panel: the panel has the focus, so it writes the clipboard.
    // It reaches every frame of the tab; only the one with the job answers.
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (host.hidden) return
      if (message?.type === 'resumeiq:get-job') {
        try {
          sendResponse({ text: captureJob() })
        } catch (err) {
          sendResponse({ error: err.message || 'Something went wrong.' })
        }
      } else if (message?.type === 'resumeiq:job-copied') {
        showCopied()
      }
    })

    // navigator.clipboard works while the click counts as a user gesture. execCommand('copy')
    // (allowed by the "clipboardWrite" permission) is the fallback.
    async function writeClipboard(text) {
      try {
        await navigator.clipboard.writeText(text)
        return
      } catch {
        // Fall through.
      }
      const active = document.activeElement
      const area = document.createElement('textarea')
      area.value = text
      area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;'
      document.documentElement.append(area)
      area.select()
      let ok = false
      try {
        ok = document.execCommand('copy')
      } finally {
        area.remove()
        active?.focus?.()
      }
      if (!ok) throw new Error('Could not write to the clipboard.')
    }

    // ---- Show the button only while signed in and a job is open ----

    // Unknown until the background worker answers, so the button starts hidden.
    let signedIn = false

    function update() {
      if (!host.isConnected) document.documentElement.append(host)
      host.hidden = !signedIn || !findJob()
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
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true })
    // Safety net for changes the observer doesn't report (e.g. a panel shown by CSS).
    setInterval(schedule, 1000)
    update()

    // ---- Sign-in state and theme color ----

    async function loadState() {
      try {
        const state = await chrome.runtime.sendMessage({ type: 'resumeiq:get-capture-state' })
        signedIn = Boolean(state?.signedIn)
        if (state?.accent) host.style.setProperty('--accent', state.accent)
      } catch {
        // Extension reloaded or service worker unavailable: keep what we had.
      }
      update()
    }

    // The background worker says when the user signs in or out anywhere.
    chrome.runtime.onMessage.addListener((message) => {
      if (message?.type === 'resumeiq:session-changed') loadState()
    })
    // Pick up a theme change made in the web app when the user comes back to this tab.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') loadState()
    })
    loadState()
  }

  return { mount, isVisible, textOf, oneLine, tidy, findVisible, findNear }
})()
