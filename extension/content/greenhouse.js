// Greenhouse job boards (job-boards.greenhouse.io and the boards companies embed in their own
// careers pages): copies the open job, word for word:
//
//   <job header: title and location>
//
//   <job description>
//
// The header's buttons (e.g. "Apply") are left out. The button itself is in capture-button.js.
;(() => {
  const { mount, isVisible, textOf } = resumeiqCapture

  const SELECTORS = {
    header: 'div.job__header',
    description: 'div.job__description.body',
  }

  // The job description that's on screen, or null (job list, application form only, ...).
  function findJob() {
    return [...document.querySelectorAll(SELECTORS.description)].find(isVisible) ?? null
  }

  // The header's text without its buttons, one line per block (title, location).
  function headerText(header) {
    if (!header) return ''
    return [...header.children]
      .filter((el) => !el.matches('button, [role="button"], .btn'))
      .map(textOf)
      .filter(Boolean)
      .join('\n')
  }

  function captureJob() {
    const descriptionEl = findJob()
    const description = textOf(descriptionEl)
    if (!description) throw new Error('Could not find the job description.')
    const header = headerText(document.querySelector(SELECTORS.header))
    return header ? `${header}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
