// Paylocity job boards (recruiting.paylocity.com and other *.paylocity.com hosts): copies the open
// job, word for word:
//
//   <job title>
//   <location>
//
//   <job description and requirements>
//
// The button itself is in capture-button.js.
;(() => {
  const { mount, isVisible, textOf } = resumeiqCapture

  const SELECTORS = {
    details: '.job-preview-details',
    title: '.job-preview-title',
    location: '.preview-location',
    applyButton: '.mobile-apply-btn',
  }

  // The job details that are on screen, or null.
  function findJob() {
    return [...document.querySelectorAll(SELECTORS.details)].find(isVisible) ?? null
  }

  // Paylocity pads the text with <p><br></p> paragraphs: drop whitespace-only lines and keep at
  // most one blank line in a row.
  const tidy = (text) =>
    text
      .split('\n')
      .map((line) => (line.trim() ? line : ''))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()

  // The details hold the "Description" and "Requirements" headers and their sections, plus an
  // Apply button shown on small screens. Read every part but the button.
  function detailsText(details) {
    return [...details.children]
      .filter((child) => !child.matches(SELECTORS.applyButton))
      .map(textOf)
      .filter(Boolean)
      .join('\n\n')
  }

  // The location line ("Fully Remote • Falls Church, VA") is laid out over several source lines.
  const oneLine = (el) => textOf(el).replace(/\s+/g, ' ')

  function captureJob() {
    const details = findJob()
    const description = details ? tidy(detailsText(details)) : ''
    if (!description) throw new Error('Could not find the job description.')
    const header = [
      oneLine(document.querySelector(SELECTORS.title)),
      oneLine(document.querySelector(SELECTORS.location)),
    ]
      .filter(Boolean)
      .join('\n')
    return header ? `${header}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
