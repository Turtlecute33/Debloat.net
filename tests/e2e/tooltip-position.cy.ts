import { formatAssertionMessage } from '@tests/shared/FormatAssertionMessage';

const TooltipIndexes = Array.from({ length: 15 }, (_, index) => index);

describe('documentation tooltip', () => {
  // Regression test for a bug where the first or the last lines of long documentation were outside
  // of the window, and scrolling inside the tooltip did not reveal them.
  [
    { width: 1366, height: 650 },
    { width: 360, height: 740 },
  ].forEach(({ width, height }) => {
    it(`fits in a window of ${width}x${height}`, () => {
      // arrange
      cy.viewport(width, height);
      cy.visit('/');
      const tallTooltips = new Array<number>();
      TooltipIndexes.forEach((index) => {
        // act
        openTooltipInMiddleOfWindow(index, height);
        // assert
        getOpenTooltip().should(($tooltip) => {
          const { top, bottom } = $tooltip[0].getBoundingClientRect();
          const message = formatAssertionMessage([
            `Tooltip: ${index}`, `Top: ${top}`, `Bottom: ${bottom}`, `Window height: ${height}`,
          ]);
          expect(top, message).to.be.at.least(0);
          expect(bottom, message).to.be.at.most(height);
        }).then(($tooltip) => {
          if (isTallerThanSpaceOnBothSides($tooltip[0], height)) {
            tallTooltips.push(index);
          }
        });
      });
      cy.wrap(tallTooltips) // Without them the test proves nothing
        .should('not.have.length', 0);
    });
  });
});

function openTooltipInMiddleOfWindow(index: number, windowHeight: number) {
  cy.get('.row .tooltip__trigger')
    .eq(index)
    .as('trigger');
  cy.get('@trigger')
    .scrollIntoView({ offset: { top: -windowHeight / 2, left: 0 } });
  cy.get('@trigger')
    .trigger('mouseenter', { force: true }); // Without scrolling again
  cy.get('@trigger')
    .parent()
    .find('.tooltip__overlay--visible');
}

function getOpenTooltip() {
  return cy.get('.tooltip__overlay--visible .tooltip__display');
}

function isTallerThanSpaceOnBothSides(tooltip: HTMLElement, windowHeight: number): boolean {
  const trigger = tooltip.closest('.tooltip')?.querySelector('.tooltip__trigger');
  const content = tooltip.querySelector('.tooltip__content');
  if (!trigger || !content) {
    throw new Error('Missing elements of the tooltip');
  }
  const { top, bottom } = trigger.getBoundingClientRect();
  return content.scrollHeight > Math.max(top, windowHeight - bottom);
}
