// Dover job boards (app.dover.com and other *.dover.com hosts): copies the open job, word for word:
//
//   <job title>
//   <location · employment type · salary>
//
//   <job description>
//
// The button itself is in capture-button.js.
;(() => {
  const { mount, textOf, oneLine, tidy, findVisible, findNear } = resumeiqCapture

  // Dover's class names are generated (styled-components and emotion). The readable prefix of a
  // styled-components class ("typography__TitleLarge-irKgSU") stays when the hash changes, so
  // match on that prefix. The details row has only an emotion class ("css-1oyjdsk"), so it is
  // found from the icons in its items instead, with the class as a fallback.
  const SELECTORS = {
    description: '[class*="styles__StyledHtmlWrapper"]',
    header: '[class*="styles__HeaderContent"]',
    title: '[class*="typography__TitleLarge"]',
    detailIcon: '[class*="InboundApplication__AccentIcon"]',
    details: '.css-1oyjdsk',
  }

  // The job description that's on screen, or null (job list, ...).
  function findJob() {
    return findVisible(SELECTORS.description)
  }

  // The row of details under the title: each item is an icon and a text. The first icon in the
  // header belongs to its first item ("Remote (United States)"). The "View all jobs" link below
  // also has an icon, but sits outside this row.
  function findDetails(header) {
    const icon = header?.querySelector(SELECTORS.detailIcon)
    return icon?.parentElement?.parentElement ?? document.querySelector(SELECTORS.details)
  }

  // The details on one line: "Remote (United States) · Full-time · $190,000 - $220,000 / yr".
  function detailsText(row) {
    if (!row) return ''
    const items = [...row.children].map(oneLine).filter(Boolean)
    return items.length ? items.join(' · ') : oneLine(row)
  }

  function captureJob() {
    const job = findJob()
    const description = tidy(textOf(job))
    if (!description) throw new Error('Could not find the job description.')
    const header = findVisible(SELECTORS.header)
    const title = oneLine(header?.querySelector(SELECTORS.title) ?? findNear(job, SELECTORS.title))
    const top = [title, detailsText(findDetails(header))].filter(Boolean).join('\n')
    return top ? `${top}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
