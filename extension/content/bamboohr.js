// BambooHR job boards (<company>.bamboohr.com/careers and the boards companies embed in their
// own careers pages): copies the open job, word for word:
//
//   <job title>
//   <department - location>
//
//   <job description>
//
// The button itself is in capture-button.js.
;(() => {
  const { mount, isVisible, textOf } = resumeiqCapture

  // BambooRichText and data-fabric-component are stable. The header's class (fabric-1igheb2-content)
  // is generated and may change between releases, so it is only a fallback: the header is found
  // as the parent of the "Headline" h1 instead.
  const SELECTORS = {
    description: 'div.BambooRichText',
    headline: 'h1[data-fabric-component="Headline"]',
    header: 'div.fabric-1igheb2-content',
  }

  // The job description that's on screen, or null.
  function findJob() {
    return [...document.querySelectorAll(SELECTORS.description)].find(isVisible) ?? null
  }

  // The block with the job title and the "department - location" line under it.
  function findHeader() {
    const headline = [...document.querySelectorAll(SELECTORS.headline)].find(isVisible)
    return headline?.parentElement ?? document.querySelector(SELECTORS.header)
  }

  function captureJob() {
    // BambooHR leaves empty paragraphs between sections; keep at most one blank line in a row.
    const description = textOf(findJob()).replace(/\n{3,}/g, '\n\n')
    if (!description) throw new Error('Could not find the job description.')
    const header = textOf(findHeader()).replace(/\n{2,}/g, '\n')
    return header ? `${header}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
