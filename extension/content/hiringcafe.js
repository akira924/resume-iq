// HiringCafe (hiringcafe.com): marks job cards in the list whose company already has a folder in the
// ResumeIQ save location (see applied-marker.js).
;(() => {
  const SELECTORS = {
    // Every card has a "Job Posting" link to /job/<slug>; the card is its rounded white box.
    cardLink: 'a[href*="/job/"]',
    card: 'div.rounded-xl',
    // The row with the company logo and "<b>Company</b>: <blurb>". The title is bold too, so the
    // company name is the bold span inside the blurb.
    cardCompany: 'span.line-clamp-3.font-light span.font-bold',
    cardLogo: 'picture img[alt]',
  }

  function findCards() {
    const cards = new Set()
    for (const link of document.querySelectorAll(SELECTORS.cardLink)) {
      const card = link.closest(SELECTORS.card)
      if (card) cards.add(card)
    }
    return cards
  }

  function companyOf(card) {
    return (
      resumeiqApplied.firstTextOf(card.querySelector(SELECTORS.cardCompany)) ||
      card.querySelector(SELECTORS.cardLogo)?.alt ||
      ''
    )
  }

  resumeiqApplied.watch({
    findCards,
    companyOf,
    // Top right of the card, just under the "3d" posted-time label pinned in that corner. The
    // title keeps a right margin for that label, so the mark doesn't cover it. The mark goes
    // before the card's content box (which clips its overflow) and is positioned against the
    // card, which is already `relative`. Skip the mark itself: once inserted it is the card's first
    // child, and anchoring to it would make every update remove and re-add it.
    markBefore: (card) => card.querySelector(':scope > :not([data-resumeiq-applied])'),
    markStyle: 'position:absolute;top:28px;right:8px;z-index:2;',
  })
})()
