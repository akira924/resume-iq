// Jobright (jobright.ai): copies the open job, word for word:
//
//   Company: <company name>
//   <job title>
//   <job metadata: location, work model, salary, ...>
//
//   <company summary>
//
//   <job overview sections>
//
// The button itself is in capture-button.js.
//
// It also marks job cards in the list whose company already has a folder in the ResumeIQ save
// location (see applied-marker.js).
;(() => {
  const { mount, isVisible, textOf } = resumeiqCapture

  // Jobright's class names end in a build hash (index_job-title__Ok618) that can change, so match
  // on the stable prefix.
  const SELECTORS = {
    overview: '#overview-1',
    company: '[class*="index_companyDescription__"] h2',
    title: 'h1[class*="index_job-title__"]',
    metadata: '[class*="index_job-metadata-row__"]',
    summary: '[class*="index_company-summary__"]',
    // A job card in the list, and the company name in it.
    card: '.job-card-flag-classname',
    cardCompany: '[class*="index_company-name__"]',
    // The first of the card's action buttons (ban, heart, ...), not counting our own mark.
    cardAction: '[class*="index_actions-group__"] > :not([data-resumeiq-applied])',
  }

  // The job overview that's on screen, or null.
  function findJob() {
    const overview = document.querySelector(SELECTORS.overview)
    return overview && isVisible(overview) ? overview : null
  }

  // Drop whitespace-only lines and keep at most one blank line in a row.
  const tidy = (text) =>
    text
      .split('\n')
      .map((line) => (line.trim() ? line : ''))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()

  const oneLine = (el) => textOf(el).replace(/\s+/g, ' ')

  // Only the <section>s of the overview (outermost ones, so nested sections aren't copied twice),
  // skipping the first two.
  function overviewText(overview) {
    return [...overview.querySelectorAll('section')]
      .filter((section) => !section.parentElement.closest(`${SELECTORS.overview} section`))
      .slice(2)
      .map(textOf)
      .filter(Boolean)
      .join('\n\n')
  }

  // One line per metadata item. They sit side by side, so they are read one by one instead of as
  // the row's text.
  function metadataText() {
    const row = document.querySelector(SELECTORS.metadata)
    if (!row) return ''
    return [...row.children].map(oneLine).filter(Boolean).join('\n')
  }

  function captureJob() {
    const overview = findJob()
    const description = overview ? tidy(overviewText(overview)) : ''
    if (!description) throw new Error('Could not find the job description.')
    const company = oneLine(document.querySelector(SELECTORS.company))
    const header = [
      company && `Company: ${company}`,
      oneLine(document.querySelector(SELECTORS.title)),
      metadataText(),
    ]
      .filter(Boolean)
      .join('\n')
    const summary = tidy(textOf(document.querySelector(SELECTORS.summary)))
    return [header, summary, description].filter(Boolean).join('\n\n')
  }

  mount({ findJob, captureJob })
  resumeiqApplied.watch({
    findCards: () => document.querySelectorAll(SELECTORS.card),
    companyOf: (card) => resumeiqApplied.firstTextOf(card.querySelector(SELECTORS.cardCompany)),
    markBefore: (card) => card.querySelector(SELECTORS.cardAction),
  })
})()
