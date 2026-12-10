// ADP job boards (workforcenow.adp.com, myjobs.adp.com and other *.adp.com career sites): copies
// the open job, word for word:
//
//   <job title>
//   <worker category>
//   <locations>
//
//   <job description>
//
// The button itself is in capture-button.js.
;(() => {
  const { mount, isVisible, textOf } = resumeiqCapture

  const SELECTORS = {
    description: 'div.job-description-data',
    title: 'h2.job-description-title',
    details: 'div.job-description-details-sub-left-container',
  }

  // The job description that's on screen, or null.
  function findJob() {
    return [...document.querySelectorAll(SELECTORS.description)].find(isVisible) ?? null
  }

  // The nearest visible element matching selector around the description, so the title and
  // details belong to the same job as the description.
  function findNear(description, selector) {
    for (let el = description.parentElement; el; el = el.parentElement) {
      const match = [...el.querySelectorAll(selector)].find(isVisible)
      if (match) return match
    }
    return null
  }

  function captureJob() {
    const descriptionEl = findJob()
    // Keep at most one blank line in a row.
    const description = textOf(descriptionEl).replace(/\n{3,}/g, '\n\n')
    if (!description) throw new Error('Could not find the job description.')
    const header = [
      textOf(findNear(descriptionEl, SELECTORS.title)),
      textOf(findNear(descriptionEl, SELECTORS.details)),
    ]
      .filter(Boolean)
      .join('\n')
      .replace(/\n{2,}/g, '\n')
    return header ? `${header}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
