// Remote Rocketship (remoterocketship.com): copies the open job, word for word:
//
//   <company name>
//
//   <job page: title, tags, where the job comes from, description, requirements, benefits, ...>
//
// The apply area (Apply Now, resume and save buttons) is left out. The button itself is in
// capture-button.js.
;(() => {
  const { mount, isVisible, textOf } = resumeiqCapture

  const SELECTORS = {
    job: '[data-component="job-main"]',
    company: '[data-component="company-overview"] h2',
    applyArea: '[data-component="apply-area"]',
  }

  // The job that's on screen, or null.
  function findJob() {
    return [...document.querySelectorAll(SELECTORS.job)].find(isVisible) ?? null
  }

  // Drop whitespace-only lines and keep at most one blank line in a row.
  const tidy = (text) =>
    text
      .split('\n')
      .map((line) => (line.trim() ? line : ''))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()

  // The job's text without the apply area. Parts are read one by one (innerText skips the hidden
  // ones, such as the info tooltips) and the apply area is passed over.
  function jobText(job) {
    return [...job.children]
      .filter((child) => !child.matches(SELECTORS.applyArea))
      .map(textOf)
      .filter(Boolean)
      .join('\n\n')
  }

  function captureJob() {
    const job = findJob()
    const description = job ? tidy(jobText(job)) : ''
    if (!description) throw new Error('Could not find the job description.')
    // The first company overview: the page has one for wide screens and one for small screens.
    const company = textOf(document.querySelector(SELECTORS.company)).replace(/\s+/g, ' ')
    return company ? `${company}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
