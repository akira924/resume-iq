// Dayforce job boards (jobs.dayforcehcm.com and other *.dayforcehcm.com hosts): copies the open
// job, word for word:
//
//   <job title>
//   <locations>
//
//   <job description>
//
// The button itself is in capture-button.js.
;(() => {
  const { mount, textOf, oneLine, tidy, findVisible, findNear } = resumeiqCapture

  const SELECTORS = {
    description: '[test-id="job-detail-body"]',
    title: '[test-id="job-detail-title"]',
    locations: '[test-id="job-detail-location-list"]',
    locationName: '[test-id="job-detail-location-name"]',
  }

  // The job description that's on screen, or null (job list, application form, ...).
  function findJob() {
    return findVisible(SELECTORS.description)
  }

  // The locations on one line: "Virtual • United States". The names and the bullets between them
  // are separate inline spans, so the list's own text runs them together ("Virtual•"); the names
  // are read one by one and joined instead.
  function locationsText(list) {
    if (!list) return ''
    const names = [...list.querySelectorAll(SELECTORS.locationName)].map(oneLine).filter(Boolean)
    return names.length ? names.join(' • ') : oneLine(list)
  }

  function captureJob() {
    const job = findJob()
    const description = tidy(textOf(job))
    if (!description) throw new Error('Could not find the job description.')
    const header = [
      oneLine(findNear(job, SELECTORS.title)),
      locationsText(findNear(job, SELECTORS.locations)),
    ]
      .filter(Boolean)
      .join('\n')
    return header ? `${header}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
