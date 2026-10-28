import { useEffect } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';

interface PopoverPosition {
  top: number;
  left: number;
  width: number;
}

interface AnchoredPopoverEffectsOptions {
  open: boolean;
  width: number;
  triggerRef: RefObject<HTMLElement | null>;
  wrapperRef: RefObject<HTMLElement | null>;
  setPosition: Dispatch<SetStateAction<PopoverPosition>>;
  setOpen: Dispatch<SetStateAction<boolean>>;
}

/** Shared effects only: callers retain state, triggers, rendering and action behavior. */
export function useAnchoredPopoverEffects({
  open, width, triggerRef, wrapperRef, setPosition, setOpen,
}: AnchoredPopoverEffectsOptions): void {
  useEffect(() => {
    if (!open || !triggerRef.current) {
      return undefined;
    }

    const updatePosition = () => {
      if (!triggerRef.current) {
        return;
      }

      const rect = triggerRef.current.getBoundingClientRect();
      const maxWidth = Math.min(width, window.innerWidth - 24);
      const nextLeft = Math.min(
        Math.max(12, rect.left),
        Math.max(12, window.innerWidth - maxWidth - 12)
      );

      setPosition({
        top: Math.min(rect.bottom + 8, window.innerHeight - 24),
        left: nextLeft,
        width: maxWidth,
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, triggerRef, width, setPosition]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open, wrapperRef, setOpen]);
}
