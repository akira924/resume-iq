// Jobvite job boards (jobs.jobvite.com and other *.jobvite.com hosts): copies the open job, word
// for word:
//
//   <job title>
//   <department | location>
//
//   <job description>
//
// The button itself is in capture-button.js.
;(() => {
  const { mount, isVisible, textOf } = resumeiqCapture

  const SELECTORS = {
    description: '.jv-job-detail-description',
    title: 'h2.jv-header',
    meta: '.jv-job-detail-meta',
    separator: '.jv-inline-separator',
  }

  // The job description that's on screen, or null.
  function findJob() {
    return [...document.querySelectorAll(SELECTORS.description)].find(isVisible) ?? null
  }

  // Jobvite pads the description with &nbsp; paragraphs: drop whitespace-only lines and keep at
  // most one blank line in a row.
  const tidy = (text) =>
    text
      .split('\n')
      .map((line) => (line.trim() ? line : ''))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()

  // The meta line ("Engineering", "Remote - United States", ...) is split by empty separator spans
  // that are drawn with CSS, so its own text would run the parts together. Read the parts between
  // separators and join them with " | ".
  function metaText() {
    const meta = document.querySelector(SELECTORS.meta)
    if (!meta) return ''
    const parts = ['']
    for (const node of meta.childNodes) {
      if (node.nodeType === Node.ELEMENT_NODE && node.matches(SELECTORS.separator)) parts.push('')
      else parts[parts.length - 1] += node.textContent
    }
    return parts
      .map((part) => part.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join(' | ')
  }

  function captureJob() {
    const description = tidy(textOf(findJob()))
    if (!description) throw new Error('Could not find the job description.')
    const title = textOf(document.querySelector(SELECTORS.title)).replace(/\s+/g, ' ')
    const header = [title, metaText()].filter(Boolean).join('\n')
    return header ? `${header}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
