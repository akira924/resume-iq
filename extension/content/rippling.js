// Rippling job boards (ats.rippling.com and the boards companies embed in their own careers
// pages): copies the open job, word for word:
//
//   <job title>
//
//   <job description>
//
// The button itself is in capture-button.js.
;(() => {
  const { mount, isVisible, textOf } = resumeiqCapture

  // ATS_htmlPreview is Rippling's stable class name. The title's class (css-y51iej) is generated
  // and may change between releases, so it is only a fallback: the title is found as the h1 next
  // to the description instead.
  const SELECTORS = {
    description: 'div.ATS_htmlPreview',
    title: 'h1.css-y51iej',
  }

  // The job description that's on screen, or null.
  function findJob() {
    return [...document.querySelectorAll(SELECTORS.description)].find(isVisible) ?? null
  }

  // The nearest h1 around the description that is not part of it (the description has its own
  // h1 headings, such as "About the Role").
  function findTitle(description) {
    for (let el = description.parentElement; el; el = el.parentElement) {
      const h1 = [...el.querySelectorAll('h1')].find((h) => !description.contains(h) && isVisible(h))
      if (h1) return h1
    }
    return document.querySelector(SELECTORS.title)
  }

  function captureJob() {
    const descriptionEl = findJob()
    // Rippling leaves empty paragraphs between sections; keep at most one blank line in a row.
    const description = textOf(descriptionEl).replace(/\n{3,}/g, '\n\n')
    if (!description) throw new Error('Could not find the job description.')
    const title = textOf(findTitle(descriptionEl))
    return title ? `${title}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
