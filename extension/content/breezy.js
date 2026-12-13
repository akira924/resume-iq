// Breezy HR job boards (*.breezy.hr, such as acme.breezy.hr): copies the open job, word for word:
//
//   <job title>
//   <type · department · salary>
//   <location>
//
//   <job description>
//
// The button itself is in capture-button.js.
;(() => {
  const { mount, textOf, oneLine, tidy, findVisible } = resumeiqCapture

  const SELECTORS = {
    description: '.position-description .description',
    banner: '.banner',
    title: 'h1',
    meta: 'ul.meta',
  }

  // The job description that's on screen, or null (job list, application form, ...).
  function findJob() {
    return findVisible(SELECTORS.description)
  }

  // The title on one line, then one line per meta list. The meta items are inline boxes, so the
  // banner's own text can run them together ("Full-TimeAI Cloud"); they are read one by one and
  // joined with " · " instead.
  function bannerText() {
    const banner = findVisible(SELECTORS.banner)
    if (!banner) return ''
    const title = oneLine(banner.querySelector(SELECTORS.title))
    const metaLines = [...banner.querySelectorAll(SELECTORS.meta)]
      .map((list) => [...list.children].map(oneLine).filter(Boolean).join(' · '))
      .filter(Boolean)
    const lines = [title, ...metaLines].filter(Boolean)
    return lines.length ? lines.join('\n') : textOf(banner)
  }

  function captureJob() {
    const description = tidy(textOf(findJob()))
    if (!description) throw new Error('Could not find the job description.')
    const banner = bannerText()
    return banner ? `${banner}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
