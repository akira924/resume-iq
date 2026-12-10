// JazzHR job boards (<company>.applytojob.com): copies the open job, word for word:
//
//   <job title>
//   <location>
//   <employment type>
//   <experience>
//
//   <job description>
//
// The button itself is in capture-button.js.
;(() => {
  const { mount, isVisible, textOf } = resumeiqCapture

  const SELECTORS = {
    description: '#job-description',
    title: '.job-header h2',
    attributes: '.job-header .job-attributes-container',
  }

  // The job description that's on screen, or null.
  function findJob() {
    const description = document.querySelector(SELECTORS.description)
    return description && isVisible(description) ? description : null
  }

  // One line per attribute (location, employment type, experience). They sit side by side on
  // wide screens, so they are read one by one instead of as the container's text.
  function attributesText() {
    const container = document.querySelector(SELECTORS.attributes)
    if (!container) return ''
    return [...container.children].map(textOf).filter(Boolean).join('\n')
  }

  function captureJob() {
    // The description separates sections with <br>s; keep at most one blank line in a row.
    const description = textOf(findJob()).replace(/\n{3,}/g, '\n\n')
    if (!description) throw new Error('Could not find the job description.')
    const header = [textOf(document.querySelector(SELECTORS.title)), attributesText()]
      .filter(Boolean)
      .join('\n')
    return header ? `${header}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
