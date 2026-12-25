import {
  onUnmounted, ref, shallowReadonly, watch,
} from 'vue';
import { throttle } from '@/application/Common/Timing/Throttle';
import type { Ref } from 'vue';
import type { LifecycleHook } from '../../Shared/Hooks/Common/LifecycleHook';

const ThrottleInMs = 15;

export function useDragHandler(
  draggableElementRef: Readonly<Ref<HTMLElement | undefined>>,
  onDragged: (displacementX: number) => void,
  dragDomModifier: DragDomModifier = new GlobalDocumentDragDomModifier(),
  throttler = throttle,
  onTeardown: LifecycleHook = onUnmounted,
) {
  const isDragging = ref(false);

  let initialPointerX: number | undefined;

  const onDrag = throttler((event: PointerEvent) => {
    if (initialPointerX === undefined) {
      throw new Error('Resize action started without an initial X coordinate.');
    }
    const displacementX = event.clientX - initialPointerX;
    initialPointerX = event.clientX;
    /*
      Reported through a callback, not a ref: a watcher does not run when the value stays the same,
      so all but the first of several equally long moves would be lost.
    */
    onDragged(displacementX);
  }, ThrottleInMs);

  const stopDrag = () => {
    isDragging.value = false;
    dragDomModifier.removeEventListenerFromDocument('pointermove', onDrag);
    dragDomModifier.removeEventListenerFromDocument('pointerup', stopDrag);
    dragDomModifier.removeEventListenerFromDocument('pointercancel', stopDrag);
  };

  const startDrag = (event: PointerEvent) => {
    isDragging.value = true;
    initialPointerX = event.clientX;
    dragDomModifier.addEventListenerToDocument('pointermove', onDrag);
    dragDomModifier.addEventListenerToDocument('pointerup', stopDrag);
    dragDomModifier.addEventListenerToDocument('pointercancel', stopDrag);
    event.stopPropagation();
    event.preventDefault();
  };

  watch(draggableElementRef, (element) => {
    if (!element) {
      initialPointerX = undefined;
      return;
    }
    initializeElement(element);
  }, { immediate: true });

  function initializeElement(element: HTMLElement) {
    element.style.touchAction = 'none'; // Disable default touch behavior, necessary for resizing functionality to work correctly on touch-enabled devices
    element.addEventListener('pointerdown', startDrag);
  }

  onTeardown(() => {
    stopDrag();
  });

  return {
    isDragging: shallowReadonly(isDragging),
  };
}

export interface DragDomModifier {
  addEventListenerToDocument(
    type: keyof DocumentEventMap,
    handler: EventListener,
  ): void;
  removeEventListenerFromDocument(
    type: keyof DocumentEventMap,
    handler: EventListener,
  ): void;
}

class GlobalDocumentDragDomModifier implements DragDomModifier {
  public addEventListenerToDocument(
    type: keyof DocumentEventMap,
    listener: EventListener,
  ): void {
    document.addEventListener(type, listener);
  }

  public removeEventListenerFromDocument(
    type: keyof DocumentEventMap,
    listener: EventListener,
  ): void {
    document.removeEventListener(type, listener);
  }
}
