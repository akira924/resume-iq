// Greenhouse: copies the open job, word for word. Two layouts:
//
// Job boards (job-boards.greenhouse.io and the boards companies embed in their own careers
// pages):
//
//   <job header: title and location>
//
//   <job description>
//
// The header's buttons (e.g. "Apply") are left out.
//
// MyGreenhouse (my.greenhouse.io), the job panel next to the job list:
//
//   <job title>
//   Company: <company>
//
//   <job description>
//
// The button itself is in capture-button.js.
;(() => {
  const { mount, textOf, oneLine, findVisible, findNear } = resumeiqCapture

  const SELECTORS = {
    // Job boards
    header: 'div.job__header',
    description: 'div.job__description.body',
    // MyGreenhouse
    myDescription: 'div.application-description.body',
    myTitle: 'h2.application-form-header--title',
    myCompany: 'h3.application-form-header--company-name',
    // MyGreenhouse job list
    card: '[data-provides="search-result"]',
    cardCompany: 'h4.section-title + p',
    // The card's bottom row ("Viewed · Just now", "Posted · 2 days ago").
    cardFooterText: 'a > div:last-child > p',
  }

  // The job description that's on screen, or null (job list, application form only, ...).
  function findJob() {
    return findVisible(SELECTORS.description) ?? findVisible(SELECTORS.myDescription)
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

    let header
    if (descriptionEl.matches(SELECTORS.myDescription)) {
      const title = oneLine(findNear(descriptionEl, SELECTORS.myTitle))
      const company = oneLine(findNear(descriptionEl, SELECTORS.myCompany))
      header = [title, company && `Company: ${company}`].filter(Boolean).join('\n')
    } else {
      header = headerText(document.querySelector(SELECTORS.header))
    }

    return header ? `${header}\n\n${description}` : description
  }

  mount({ findJob, captureJob })

  // MyGreenhouse job list: mark cards of companies the user already generated a resume for. The
  // mark sits at the bottom right of the card: it's an item of the card's bottom row, moved after
  // the row's text with `order` and pushed to the right edge with `margin-left: auto`.
  if (location.hostname === 'my.greenhouse.io') {
    resumeiqApplied.watch({
      findCards: () => document.querySelectorAll(SELECTORS.card),
      companyOf: (card) => resumeiqApplied.firstTextOf(card.querySelector(SELECTORS.cardCompany)),
      markBefore: (card) => card.querySelector(SELECTORS.cardFooterText),
      markStyle: 'order:1;margin-left:auto;',
    })
  }
})()
