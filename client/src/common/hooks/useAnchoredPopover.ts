import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';

export interface PopoverPosition {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

interface Options {
  open: boolean;
  triggerRef: RefObject<HTMLElement | null>;
  popoverRef: RefObject<HTMLElement | null>;
  /** Called on an outside press (focus is not returned to the trigger). */
  onDismiss: () => void;
  /** Rough content height, used to decide whether to flip above the trigger. */
  estimatedHeight: number;
  /** Popover is at least this wide even when the trigger is narrower. */
  minWidth?: number;
}

const GAP = 6;
const MARGIN = 12;

/**
 * Positions a portalled popover under (or, when space is short, above) its trigger, keeps it attached on
 * scroll/resize and reports outside presses. Shared by the Select and DatePicker popovers.
 */
export function useAnchoredPopover({ open, triggerRef, popoverRef, onDismiss, estimatedHeight, minWidth = 0 }: Options): PopoverPosition | null {
  const [position, setPosition] = useState<PopoverPosition | null>(null);
  // Callers pass inline callbacks; a ref keeps the effect below from re-running on every render.
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - GAP - MARGIN;
    const above = rect.top - GAP - MARGIN;
    const flip = below < Math.min(estimatedHeight, 460) && above > below;
    const width = Math.max(rect.width, minWidth);
    setPosition({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
      width,
      maxHeight: Math.max(160, Math.min(flip ? above : below, Math.max(estimatedHeight, 320))),
      ...(flip ? { bottom: window.innerHeight - rect.top + GAP } : { top: rect.bottom + GAP }),
    });
  }, [triggerRef, estimatedHeight, minWidth]);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const onPress = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !popoverRef.current?.contains(target)) dismissRef.current();
    };
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    document.addEventListener('mousedown', onPress);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      document.removeEventListener('mousedown', onPress);
    };
  }, [open, place, triggerRef, popoverRef]);

  return open ? position : null;
}
