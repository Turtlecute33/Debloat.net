import { describe, expect, it } from 'vitest';
import { shallowMount } from '@vue/test-utils';
import DocumentationText from '@/presentation/components/Scripts/View/Content/Documentation/DocumentationText.vue';
import MarkdownText from '@/presentation/components/Scripts/View/Content/Markdown/MarkdownText.vue';

describe('DocumentationText.vue', () => {
  const testScenarios: ReadonlyArray<{
    readonly description: string;
    readonly docs: readonly string[];
    readonly expectedMarkdown: string;
  }> = [
    {
      description: 'renders a single entry as it is',
      docs: ['first\nsecond'],
      expectedMarkdown: 'first\nsecond',
    },
    {
      description: 'renders several entries as a list',
      docs: ['first', 'second'],
      expectedMarkdown: '- first\n- second',
    },
    {
      description: 'keeps the lines of a multi-line entry unchanged',
      docs: ['first\nsecond\nthird', 'other'],
      expectedMarkdown: '- first\n  second\n  third\n- other',
    },
  ];
  testScenarios.forEach(({ description, docs, expectedMarkdown }) => {
    it(description, () => {
      // act
      const wrapper = shallowMount(DocumentationText, { props: { docs } });

      // assert
      expect(wrapper.findComponent(MarkdownText).props('text')).to.equal(expectedMarkdown);
    });
  });
});
