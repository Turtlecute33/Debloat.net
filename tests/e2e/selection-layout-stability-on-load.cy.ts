// eslint-disable-next-line max-classes-per-file
import { formatAssertionMessage } from '@tests/shared/FormatAssertionMessage';
import { getHeaderBrandTitle } from './support/interactions/header';
import { ViewportTestScenarios } from './support/scenarios/viewport-test-scenarios';

interface Stoppable {
  stop(): void;
}

describe('script selection layout stability', () => {
  describe('during initial page load', () => {
    const testCleanup = new Array<Stoppable>();
    afterEach(() => {
      testCleanup.forEach((c) => c.stop());
      testCleanup.length = 0;
      setCpuThrottling(1);
    });
    ViewportTestScenarios.forEach(({ name, width, height }) => {
      it(`ensures layout stability on ${name}`, () => {
        // arrange
        const dimensions = new DimensionsStorage();
        cy.viewport(width, height);
        setCpuThrottling(4); // Slow enough to show brief flashes or shifts
        // act
        cy.window().then((win) => {
          // Queried each time, so that a replaced element is measured too
          testCleanup.push(new ContinuousRunner().start(() => {
            const selectionExplorer = win.document.querySelector('.explorer');
            if (selectionExplorer) {
              dimensions.add(captureDimensions(selectionExplorer));
            }
          }, 5 /* Often enough to catch a brief flash */));
        });
        cy.visit('/');
        for (const assertNextCheckpoint of Object.values(checkpoints)) {
          assertNextCheckpoint();
        }

        // assert
        const settleTimeInMs = 1000; // Shifts can also happen right after the page has loaded
        // eslint-disable-next-line cypress/no-unnecessary-waiting
        cy.wait(settleTimeInMs).then(() => {
          // Queued like the commands above. Outside of a command it would run before the page load.
          expect(dimensions.count).to.be.greaterThan(0, 'The script selection was never measured');

          const widthToleranceInPx = 0;
          const widthsInPx = dimensions.getUniqueWidths();
          expect(isWithinTolerance(widthsInPx, widthToleranceInPx))
            .to.equal(true, formatAssertionMessage([
              `Unique width values over time: ${[...widthsInPx].join(', ')}`,
              `Width changes are more than ${widthToleranceInPx}px tolerance`,
              `Captured metrics: ${dimensions.toString()}`,
            ]));

          // Tolerance allows for minor layout shifts (e.g. for icon or font loading) without
          // false test failures, while still catching a reflow of the whole selection area.
          const heightToleranceInPx = 100;
          const heightsInPx = dimensions.getUniqueHeights();
          expect(isWithinTolerance(heightsInPx, heightToleranceInPx))
            .to.equal(true, formatAssertionMessage([
              `Unique height values over time: ${[...heightsInPx].join(', ')}`,
              `Height changes are more than ${heightToleranceInPx}px tolerance`,
              `Captured metrics: ${dimensions.toString()}`,
            ]));
        });
      });
    });
  });
});

/*
  Slows the page down through the browser's debugging protocol, because Cypress has no command for
  it. Do not slow it down by queueing Cypress commands from a timer: they run in the middle of the
  test's own commands, and Cypress then failed at random with "Maximum call stack size exceeded".
*/
function setCpuThrottling(rate: number): void {
  cy.wrap(Cypress.automation('remote:debugger:protocol', {
    command: 'Emulation.setCPUThrottlingRate',
    params: { rate },
  }), { log: false });
}

class DimensionsStorage {
  private readonly dimensions = new Array<SizeDimensions>();

  public add(newDimension: SizeDimensions): void {
    if (this.dimensions.length > 0) {
      const lastDimension = this.dimensions[this.dimensions.length - 1];
      if (lastDimension.width === newDimension.width
        && lastDimension.height === newDimension.height) {
        return;
      }
    }
    this.dimensions.push(newDimension);
  }

  public get count(): number {
    return this.dimensions.length;
  }

  public getUniqueWidths(): readonly number[] {
    return [...new Set(this.dimensions.map((d) => d.width))];
  }

  public getUniqueHeights(): readonly number[] {
    return [...new Set(this.dimensions.map((d) => d.height))];
  }

  public toString(): string {
    return JSON.stringify(this.dimensions);
  }
}

function isWithinTolerance(
  numbers: readonly number[],
  tolerance: number,
) {
  let changeWithinTolerance = true;
  const [firstValue, ...otherValues] = numbers;
  let previousValue = firstValue;
  otherValues.forEach((value) => {
    const difference = Math.abs(value - previousValue);
    if (difference > tolerance) {
      changeWithinTolerance = false;
    }
    previousValue = value;
  });
  return changeWithinTolerance;
}

interface SizeDimensions {
  readonly width: number;
  readonly height: number;
}

function captureDimensions(element: Element): SizeDimensions {
  const dimensions = element.getBoundingClientRect(); // more reliable than body.scroll...
  return {
    width: Math.round(dimensions.width),
    height: Math.round(dimensions.height),
  };
}

enum ApplicationLoadStep {
  IndexHtmlLoaded = 0,
  AppVueLoaded = 1,
  HeaderBrandTitleLoaded = 2,
}

const checkpoints: Record<ApplicationLoadStep, () => void> = {
  [ApplicationLoadStep.IndexHtmlLoaded]: () => cy.get('#app').should('be.visible'),
  [ApplicationLoadStep.AppVueLoaded]: () => cy.get('.app__wrapper').should('be.visible'),
  [ApplicationLoadStep.HeaderBrandTitleLoaded]: () => getHeaderBrandTitle(),
};

class ContinuousRunner implements Stoppable {
  private timer: ReturnType<typeof setTimeout> | undefined;

  public start(callback: () => void, intervalInMs: number): this {
    this.stop();
    this.timer = setInterval(() => {
      if (this.isStopped) {
        return;
      }
      callback();
    }, intervalInMs);
    return this;
  }

  public stop() {
    if (this.timer === undefined) {
      return;
    }
    clearInterval(this.timer);
    this.timer = undefined;
  }

  private get isStopped() {
    return this.timer === undefined;
  }
}
