// ZipRecruiter: copies the job open in the job details panel, word for word:
//
//   <job title>
//   <location line under the title>
//   Company: <employer name>
//
//   <job description>
//
// The button itself is in capture-button.js.
//
// It also marks job cards in the list whose company already has a folder in the ResumeIQ save
// location (see applied-marker.js).
;(() => {
  const { mount, isVisible, textOf } = resumeiqCapture

  const SELECTORS = {
    details: 'section[data-testid="job-details"]',
    title: 'h2[data-testid="serp-job-details-title"]',
    employerHeader: 'div[data-testid="employer-details-header"]',
    description: 'div.job-description-html',
    // A job card in the list, and the company name link at its top. The class names are
    // generated and change between builds; the test ids and the /co/<company> link are stable.
    card: 'article[data-testid^="job-card-"]',
    cardCompany: 'a[href^="/co/"]',
  }

  // The job details panel that's on screen, or null. The list page can keep hidden copies.
  function findJob() {
    return [...document.querySelectorAll(SELECTORS.details)].find(isVisible) ?? null
  }

  function captureJob() {
    const details = findJob()
    if (!details) throw new Error('Open a job first.')

    const titleEl = details.querySelector(SELECTORS.title)
    // The location line ("Saratoga Springs, NY • Remote") is the <span> right after the title.
    let locationEl = titleEl?.nextElementSibling
    if (locationEl && locationEl.tagName !== 'SPAN') locationEl = null
    const companyEl = details.querySelector(`${SELECTORS.employerHeader} span`)
    const descriptionEl = details.querySelector(SELECTORS.description)

    const title = textOf(titleEl)
    const location = textOf(locationEl)
    const company = textOf(companyEl)
    const description = textOf(descriptionEl)
    if (!description) throw new Error('Could not find the job description.')

    const header = [title, location, company && `Company: ${company}`].filter(Boolean)
    return `${header.join('\n')}\n\n${description}`
  }

  mount({ findJob, captureJob })
  resumeiqApplied.watch({
    findCards: () => document.querySelectorAll(SELECTORS.card),
    companyOf: (card) => resumeiqApplied.firstTextOf(card.querySelector(SELECTORS.cardCompany)),
  })
})()
