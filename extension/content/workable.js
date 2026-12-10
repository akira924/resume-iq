// Workable job boards (apply.workable.com and other *.workable.com hosts): copies the open job,
// word for word:
//
//   <job title>
//   <workplace | department | job type>
//   <location>
//   ...
//
//   <description>
//
//   <requirements>
//
// The button itself is in capture-button.js.
;(() => {
  const { mount, isVisible, textOf } = resumeiqCapture

  const SELECTORS = {
    title: 'h1[data-ui="job-title"]',
    sections: [
      'section[aria-labelledby="job-description-title"]',
      'section[aria-labelledby="job-requirements-title"]',
    ],
  }

  // The job description that's on screen, or null.
  function findJob() {
    const description = document.querySelector(SELECTORS.sections[0])
    return description && isVisible(description) ? description : null
  }

  // Drop whitespace-only lines and keep at most one blank line in a row.
  const tidy = (text) =>
    text
      .split('\n')
      .map((line) => (line.trim() ? line : ''))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()

  const oneLine = (el) => textOf(el).replace(/\s+/g, ' ').trim()

  // The block right after the title: a line of tags (Remote, IT, Full time) set side by side with
  // no text between them, then one block per location. Tags are joined with " | ", locations go
  // on a line each.
  function detailsText(title) {
    const details = title?.nextElementSibling
    if (!details) return ''
    return [...details.children]
      .map((part) => {
        const items = [...part.children]
        if (!items.length) return oneLine(part)
        const texts = items.map(oneLine).filter(Boolean)
        return part.tagName === 'P' ? texts.join(' | ') : texts.join('\n')
      })
      .filter(Boolean)
      .join('\n')
  }

  function captureJob() {
    if (!findJob()) throw new Error('Could not find the job description.')
    const body = SELECTORS.sections
      .map((selector) => tidy(textOf(document.querySelector(selector))))
      .filter(Boolean)
      .join('\n\n')
    const title = document.querySelector(SELECTORS.title)
    const header = [oneLine(title), detailsText(title)].filter(Boolean).join('\n')
    return header ? `${header}\n\n${body}` : body
  }

  mount({ findJob, captureJob })
})()
