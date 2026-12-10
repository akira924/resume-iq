// Ashby job boards (jobs.ashbyhq.com and the boards companies embed in their own careers
// pages): copies the open job, word for word:
//
//   <job title>
//
//   <job description>
//
// Only the "Overview" tab shows the description; on the "Application" tab the button hides.
// The button itself is in capture-button.js.
;(() => {
  const { mount, isVisible, textOf } = resumeiqCapture

  // Ashby's stable class names; the generated ones next to them (_title_dea4p_33, ...) change
  // between releases.
  const SELECTORS = {
    title: 'h1.ashby-job-posting-heading',
    description: 'div.ashby-job-posting-description',
  }

  // The job description that's on screen, or null.
  function findJob() {
    return [...document.querySelectorAll(SELECTORS.description)].find(isVisible) ?? null
  }

  function captureJob() {
    // Ashby leaves empty paragraphs between sections; keep at most one blank line in a row.
    const description = textOf(findJob()).replace(/\n{3,}/g, '\n\n')
    if (!description) throw new Error('Could not find the job description.')
    const title = textOf(document.querySelector(SELECTORS.title))
    return title ? `${title}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
