import { api } from './lib/api.js'
import { onSessionChange } from './lib/auth.js'
import { buildCoverLetterPrompt, buildResumePrompt } from './lib/aiPrompt.js'
import { refreshCompanyFolders } from './lib/downloadFolder.js'
import { DEFAULT_THEME, themeAccent } from './lib/themes.js'

// Clicking the toolbar icon opens the side panel instead of a popup.
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((err) => console.error('Failed to set side panel behavior', err))

// Signed out, server down, or no settings saved yet: fall back to the default theme.
function accentFrom(settings) {
  return themeAccent(settings.status === 'fulfilled' ? settings.value.settings?.theme : DEFAULT_THEME)
}

// For the job site capture button: whether the user is signed in (the button only shows
// then) and the theme color.
async function getCaptureState() {
  const [settings] = await Promise.allSettled([api('/resume-settings')])
  return { signedIn: settings.status === 'fulfilled', accent: accentFrom(settings) }
}

// The content script on chatgpt.com can't call the app API itself (it runs under the
// page's origin, so the session cookie and host permission don't apply). It asks here.
//
// Returns whether the user is signed in (the buttons only show then; a server error
// doesn't count as signed out), the button accent color, the resume prompt built without a job description
// (the content script appends the clipboard text under its heading) and the cover letter
// prompt, and the user's Q/A prompt (edited on the app's AI Prompt page; the resume prompt
// also includes their Tailored Company Prompt from there). `error` explains
// why the prompts are null.
async function getContext() {
  const [settings, profile, prompts] = await Promise.allSettled([
    api('/resume-settings'),
    api('/profile'),
    api('/prompts'),
  ])

  const accent = accentFrom(settings)

  if (profile.status === 'fulfilled') {
    const p = profile.value.profile
    const companyPrompt = prompts.status === 'fulfilled' ? prompts.value.companyPrompt : ''
    return {
      signedIn: true,
      accent,
      resumePrompt: buildResumePrompt(p, '', companyPrompt),
      coverLetterPrompt: buildCoverLetterPrompt(p),
      qaPrompt: prompts.status === 'fulfilled' ? prompts.value.qaPrompt : null,
      error: prompts.status === 'fulfilled' ? null : prompts.reason?.message || 'Could not load your Q/A prompt.',
    }
  }
  const status = profile.reason?.status
  const signedIn = !(status === 401 || status === 403)
  const error = signedIn
    ? profile.reason?.message || 'Could not load your ResumeIQ profile.'
    : 'Sign in to ResumeIQ first (toolbar icon → side panel).'
  return { signedIn, accent, resumePrompt: null, coverLetterPrompt: null, qaPrompt: null, error }
}

const MESSAGE_HANDLERS = {
  'resumeiq:get-context': getContext,
  'resumeiq:get-capture-state': getCaptureState,
  // For marking jobs already targeted: the company subfolders of the save location. Re-read
  // from disk when Chrome allows it without a prompt, else the list the side panel last saw.
  'resumeiq:get-company-folders': refreshCompanyFolders,
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const handler = MESSAGE_HANDLERS[message?.type]
  if (!handler) return false
  handler().then(sendResponse)
  return true // keep the channel open for the async response
})

// Tell the content scripts when the user signs in or out (in the side panel or a web tab),
// so the capture button appears or hides without a reload. Tabs without our content
// script reject the message; that's fine.
onSessionChange(async () => {
  for (const tab of await chrome.tabs.query({})) {
    chrome.tabs.sendMessage(tab.id, { type: 'resumeiq:session-changed' }).catch(() => {})
  }
})
