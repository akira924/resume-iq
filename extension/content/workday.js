// Workday job boards (<company>.wd1.myworkdayjobs.com and <host>.myworkdaysite.com): copies the
// open job, word for word:
//
//   <job title>
//
//   <job description>
//
// The button itself is in capture-button.js.
;(() => {
  const { mount, textOf, findVisible, findNear } = resumeiqCapture

  // data-automation-id is Workday's stable hook; its css-* class names are generated and change
  // between releases, so they are not used.
  const SELECTORS = {
    description: '[data-automation-id="jobPostingDescription"]',
    title: '[data-automation-id="jobPostingHeader"]',
  }

  // The job description that's on screen, or null.
  function findJob() {
    return findVisible(SELECTORS.description)
  }

  function captureJob() {
    const descriptionEl = findJob()
    // Workday separates sections with <br>s and empty paragraphs; keep at most one blank line in a row.
    const description = textOf(descriptionEl).replace(/\n{3,}/g, '\n\n')
    if (!description) throw new Error('Could not find the job description.')
    const title = textOf(findNear(descriptionEl, SELECTORS.title))
    return title ? `${title}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
