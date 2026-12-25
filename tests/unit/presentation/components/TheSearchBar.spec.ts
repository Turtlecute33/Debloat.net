import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import { shallowMount } from '@vue/test-utils';
import TheSearchBar from '@/presentation/components/TheSearchBar.vue';
import { InjectionKeys } from '@/presentation/injectionSymbols';
import { UseCollectionStateStub } from '@tests/unit/shared/Stubs/UseCollectionStateStub';
import { UseAutoUnsubscribedEventsStub } from '@tests/unit/shared/Stubs/UseAutoUnsubscribedEventsStub';
import { FilterContextStub } from '@tests/unit/shared/Stubs/FilterContextStub';

describe('TheSearchBar.vue', () => {
  describe('keyboard shortcut', () => {
    afterEach(() => {
      document.body.innerHTML = '';
    });

    it('focuses the search field on `/`', () => {
      // arrange
      const wrapper = mountComponent();

      // act
      pressKey('/');

      // assert
      expect(document.activeElement).to.equal(wrapper.find('input').element);
      wrapper.unmount();
    });

    it('leaves focus in an open dialog', () => {
      // arrange
      const wrapper = mountComponent();
      const dialog = document.createElement('div');
      dialog.setAttribute('aria-modal', 'true');
      dialog.tabIndex = -1;
      document.body.appendChild(dialog);
      dialog.focus();

      // act
      pressKey('/');

      // assert
      expect(document.activeElement).to.equal(dialog);
      wrapper.unmount();
    });
  });

  describe('search in the address', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
      window.history.replaceState({}, '', '/');
      document.body.innerHTML = '';
    });

    it('applies the search on start', async () => {
      // arrange
      const expectedQuery = 'recall';
      const filter = new FilterContextStub().withNoCurrentFilter();
      window.history.replaceState({}, '', `/?os=windows&search=${expectedQuery}`);

      // act
      const wrapper = mountComponent(filter);
      await vi.runAllTimersAsync();

      // assert
      expect(wrapper.find('input').element.value).to.equal(expectedQuery);
      const appliedQueries = filter.callHistory
        .filter((call) => call.methodName === 'applyFilter')
        .map((call) => call.args[0]);
      expect(appliedQueries).to.deep.equal([expectedQuery]);
    });

    it('applies nothing without a search', async () => {
      // arrange
      const filter = new FilterContextStub().withNoCurrentFilter();
      window.history.replaceState({}, '', '/?os=windows');

      // act
      mountComponent(filter);
      await vi.runAllTimersAsync();

      // assert
      expect(filter.callHistory).to.have.lengthOf(0);
    });
  });
});

function pressKey(key: string): void {
  document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
}

function mountComponent(filter = new FilterContextStub()) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  return shallowMount(TheSearchBar, {
    attachTo: host,
    global: {
      provide: {
        [InjectionKeys.useCollectionState.key]:
          () => new UseCollectionStateStub().withFilter(filter).get(),
        [InjectionKeys.useAutoUnsubscribedEvents.key]:
          () => new UseAutoUnsubscribedEventsStub().get(),
      },
    },
  });
}
