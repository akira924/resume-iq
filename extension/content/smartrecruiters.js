// SmartRecruiters job boards (jobs.smartrecruiters.com and other *.smartrecruiters.com hosts):
// copies the open job, word for word:
//
//   <job title>
//   <location>
//   <employment type>
//
//   <job description and additional information>
//
// The button itself is in capture-button.js.
;(() => {
  const { mount, textOf, oneLine, tidy, findVisible } = resumeiqCapture

  const SELECTORS = {
    description: '[itemprop="description"]',
    title: 'h1.job-title',
    details: 'ul.job-details',
    location: 'spl-job-location',
  }

  // The job description that's on screen, or null.
  function findJob() {
    return findVisible(SELECTORS.description)
  }

  // The location is drawn by a web component inside its own shadow root, so the list item has no
  // text of its own. Read the address and workplace type from the component's attributes instead:
  // "Campus Dr, Irvine, CA, USA (Remote)".
  function locationText(el) {
    const address = (el.getAttribute('formattedaddress') || '').trim()
    const type = (el.getAttribute('workplacetype') || '').trim()
    const workplace = type && type[0].toUpperCase() + type.slice(1)
    if (address && workplace) return `${address} (${workplace})`
    return address || workplace || oneLine(el.shadowRoot)
  }

  // One line per detail (location, employment type).
  function detailsText() {
    const list = document.querySelector(SELECTORS.details)
    if (!list) return ''
    return [...list.children]
      .map((item) => {
        const text = oneLine(item)
        if (text) return text
        const location = item.querySelector(SELECTORS.location)
        return location ? locationText(location) : ''
      })
      .filter(Boolean)
      .join('\n')
  }

  function captureJob() {
    const description = tidy(textOf(findJob()))
    if (!description) throw new Error('Could not find the job description.')
    const header = [oneLine(document.querySelector(SELECTORS.title)), detailsText()]
      .filter(Boolean)
      .join('\n')
    return header ? `${header}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
