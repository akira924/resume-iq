// Gem job boards (jobs.gem.com and other *.gem.com hosts): copies the open job, word for word:
//
//   <job title>
//   <location · department · workplace · employment type>
//
//   <job description>
//
// The button itself is in capture-button.js.
;(() => {
  const { mount, oneLine, textOf, tidy, isVisible } = resumeiqCapture

  // Gem's class names are generated ("jobPostingHeader-22"): the name stays when the number
  // changes, so match the name followed by a number. A plain prefix match isn't enough: it would
  // also hit longer names such as "jobPostingHeaderContainer-20". The title, the attributes row
  // and the description are siblings under one parent. "typography" is a common name, so the
  // description is looked up only among the title's siblings.
  const NAMES = {
    title: 'jobPostingHeader',
    attributes: 'attributesContainer',
    description: 'typography',
  }

  const hasClass = (el, name) =>
    [...el.classList].some((cls) => cls.startsWith(`${name}-`) && /^\d+$/.test(cls.slice(name.length + 1)))

  // The title's sibling with the generated class `name`, or null.
  function sibling(title, name) {
    const parent = title?.parentElement
    return parent ? ([...parent.children].find((el) => hasClass(el, name)) ?? null) : null
  }

  // The visible title that has a description next to it, or null.
  const findTitle = () =>
    [...document.querySelectorAll(`[class*="${NAMES.title}-"]`)].find(
      (el) => hasClass(el, NAMES.title) && isVisible(el) && sibling(el, NAMES.description),
    ) ?? null

  // The job description that's on screen, or null (job list, ...).
  function findJob() {
    return sibling(findTitle(), NAMES.description)
  }

  // The attributes on one line: "Remote - USA • United States · Innovation · Remote · Full-time".
  function attributesText(row) {
    if (!row) return ''
    const items = [...row.children].map(oneLine).filter(Boolean)
    return items.length ? items.join(' · ') : oneLine(row)
  }

  function captureJob() {
    const title = findTitle()
    const description = tidy(textOf(sibling(title, NAMES.description)))
    if (!description) throw new Error('Could not find the job description.')
    const top = [oneLine(title), attributesText(sibling(title, NAMES.attributes))]
      .filter(Boolean)
      .join('\n')
    return top ? `${top}\n\n${description}` : description
  }

  mount({ findJob, captureJob })
})()
