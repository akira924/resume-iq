// Hotkeys, shared by the content scripts and the side panel (sidepanel/index.html loads this
// file too). The user edits them in the side panel; they are kept in chrome.storage.local.
//
// Not chrome.commands: Chrome doesn't allow Ctrl+Alt combinations there, and keys could only
// be edited on chrome://extensions/shortcuts. The limit is that a hotkey only works while the
// side panel or a page with our content scripts has the focus.
//
// A hotkey is stored as text, such as "Alt+Q".
var resumeiqHotkeys = (() => {
  const STORAGE_KEY = 'resumeiq:hotkeys'
  const DEFAULTS = { refresh: 'Alt+Q', copyJob: 'Ctrl+Space' }

  let current = { ...DEFAULTS }
  let paused = false // while the side panel records a new hotkey
  const handlers = {} // action -> function; returning false leaves the key press to the page
  const listeners = []

  // A keydown event -> "Alt+Q", or null for a lone modifier, AltGr (types characters on many
  // keyboards), or the key-less events autofill sends.
  function fromEvent(e) {
    if (!e.key || !e.code) return null
    if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(e.key)) return null
    if (e.getModifierState('AltGraph')) return null
    // Letters follow the keyboard layout. For the rest (and letters of non-Latin layouts) use the
    // physical key, so Shift+1 is "Shift+1" and not "Shift+!".
    const key = /^[a-z]$/i.test(e.key) ? e.key.toUpperCase() : e.code.replace(/^(Key|Digit)/, '')
    return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Meta', key]
      .filter(Boolean)
      .join('+')
  }

  // Anything else would fire during normal typing.
  const isValid = (hotkey) => /^(Ctrl|Alt|Meta)\+/.test(hotkey) || /^(Shift\+)?F\d+$/.test(hotkey)

  function apply(stored) {
    current = { ...DEFAULTS, ...stored }
    for (const listener of listeners) listener(current)
  }

  chrome.storage.local.get(STORAGE_KEY).then((stored) => apply(stored[STORAGE_KEY]))
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[STORAGE_KEY]) apply(changes[STORAGE_KEY].newValue)
  })

  window.addEventListener(
    'keydown',
    (e) => {
      if (paused || !e.isTrusted) return
      const hotkey = fromEvent(e)
      const action = hotkey && Object.keys(handlers).find((name) => current[name] === hotkey)
      if (!action) return
      // Holding the key down runs the action once.
      if (!e.repeat && handlers[action]() === false) return
      e.preventDefault()
      e.stopImmediatePropagation()
    },
    true,
  )

  return {
    DEFAULTS,
    fromEvent,
    isValid,
    get: () => ({ ...current }),
    save: (hotkeys) => chrome.storage.local.set({ [STORAGE_KEY]: hotkeys }),
    on: (action, handler) => (handlers[action] = handler),
    // Calls `listener(hotkeys)` now and whenever they change.
    onChange: (listener) => {
      listeners.push(listener)
      listener(current)
    },
    setPaused: (value) => (paused = value),
  }
})()

// On a web page, refresh means the side panel of this window; the panel sets its own handler.
if (location.protocol !== 'chrome-extension:') {
  resumeiqHotkeys.on('refresh', () => {
    try {
      chrome.runtime.sendMessage({ type: 'resumeiq:refresh-panel' }).catch(() => {})
    } catch {
      // The extension was reloaded or removed; this old content script can't reach it.
    }
  })
}
