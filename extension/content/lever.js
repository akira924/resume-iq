// Lever job boards (jobs.lever.co and jobs.eu.lever.co): copies the open job, word for word:
//
//   <job title>
//   <location / team / commitment / workplace type>
//
//   <job description, every section up to the AI disclaimer>
//
// The button itself is in capture-button.js.
;(() => {
  const { mount, isVisible, textOf } = resumeiqCapture

  const SELECTORS = {
    description: '[data-qa="job-description"]',
    headline: '.posting-headline',
    category: '.posting-category',
    // The posting ends at the AI disclaimer or, on boards without one, at the bottom Apply button.
    end: '[data-qa="ai-disclaimer"], [data-qa="btn-apply-bottom"], .last-section-apply',
  }

  // The first section of the job description that's on screen, or null.
  function findJob() {
    return [...document.querySelectorAll(SELECTORS.description)].find(isVisible) ?? null
  }

  // The description section and the sections after it (requirements, closing description),
  // stopping before the AI disclaimer.
  function descriptionSections(first) {
    const sections = []
    for (let el = first; el && !el.matches(SELECTORS.end); el = el.nextElementSibling) {
      sections.push(el)
    }
    return sections
  }

  // Lever pads sections with &nbsp; paragraphs: drop whitespace-only lines and keep at most one
  // blank line in a row.
  const tidy = (text) =>
    text
      .split('\n')
      .map((line) => (line.trim() ? line : ''))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()

  // The title on one line and the categories on the next. The categories are inline boxes with no
  // whitespace between them in the HTML, so the headline's own text runs them together
  // ("CaliforniaEngineering"); they are read one by one and joined with spaces instead.
  function headlineText() {
    const headline = document.querySelector(SELECTORS.headline)
    if (!headline) return ''
    const title = textOf(headline.querySelector('h2'))
    const categories = [...headline.querySelectorAll(SELECTORS.category)]
      .map((el) => textOf(el).replace(/\s+/g, ' '))
      .filter(Boolean)
      .join(' ')
    const lines = [title, categories].filter(Boolean)
    return lines.length ? lines.join('\n') : textOf(headline)
  }

  function captureJob() {
    const description = tidy(descriptionSections(findJob()).map(textOf).filter(Boolean).join('\n\n'))
    if (!description) throw new Error('Could not find the job description.')
    const headline = headlineText()
    return headline ? `${headline}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
