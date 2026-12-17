import { useCallback, useEffect, useRef, useState } from "react";
import type React from "react";

/** Hold this long on a card to enter selection mode. */
const LONG_PRESS_MS = 450;
/** Movement beyond this before the long-press fires means the user is scrolling. */
const MOVE_CANCEL_PX = 8;
/** Distance from the list edge at which auto-scrolling starts while dragging. */
const AUTO_SCROLL_EDGE_PX = 56;
const AUTO_SCROLL_MAX_STEP_PX = 18;
const CARD_SELECTOR = "[data-chord-sheet-path]";

interface PressState {
  pointerId: number;
  path: string;
  startX: number;
  startY: number;
  wasSelected: boolean;
  longPressFired: boolean;
  timerId: number | null;
}

interface DragState {
  pointerId: number;
  /** true paints cards as selected, false paints them as unselected */
  paintSelected: boolean;
  x: number;
  y: number;
  /** Card the drag started on; painting it would undo the gesture's starting state. */
  lastPath: string;
}

export interface SongbookContainerHandlers {
  onPointerDown: React.PointerEventHandler<HTMLDivElement>;
  onPointerMove: React.PointerEventHandler<HTMLDivElement>;
  onPointerUp: React.PointerEventHandler<HTMLDivElement>;
  onPointerCancel: React.PointerEventHandler<HTMLDivElement>;
  onClickCapture: React.MouseEventHandler<HTMLDivElement>;
  onContextMenu: React.MouseEventHandler<HTMLDivElement>;
}

export interface SongbookSelection {
  selectedPaths: Set<string>;
  selectionMode: boolean;
  selectedCount: number;
  allSelected: boolean;
  isDragSelecting: boolean;
  toggleSelection: (path: string) => void;
  toggleSelectAll: () => void;
  clearSelection: () => void;
  containerHandlers: SongbookContainerHandlers;
}

function cardPathFrom(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  return target.closest(CARD_SELECTOR)?.getAttribute("data-chord-sheet-path") ?? null;
}

/**
 * Gmail-style selection for My Chord Sheets: no checkboxes until the user
 * long-presses a card, then taps toggle cards and dragging paints every card
 * the finger crosses (selecting, or deselecting when the gesture starts on an
 * already-selected card). Selected cards are the mode, so clearing the last
 * one leaves it automatically.
 */
export function useSongbookSelection(
  containerRef: React.RefObject<HTMLDivElement | null>,
  availablePaths: string[],
  visiblePaths: string[]
): SongbookSelection {
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(() => new Set());
  const [isDragSelecting, setIsDragSelecting] = useState(false);

  const pressRef = useRef<PressState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const autoScrollFrameRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);

  const selectionMode = selectedPaths.size > 0;
  const selectedCount = selectedPaths.size;
  const allSelected =
    visiblePaths.length > 0 && visiblePaths.every((path) => selectedPaths.has(path));

  useEffect(() => {
    setSelectedPaths((prev) => {
      if (prev.size === 0) return prev;
      const available = new Set(availablePaths);
      const next = new Set([...prev].filter((path) => available.has(path)));
      return next.size === prev.size ? prev : next;
    });
  }, [availablePaths]);

  const setPathSelected = useCallback((path: string, selected: boolean) => {
    setSelectedPaths((prev) => {
      if (prev.has(path) === selected) return prev;
      const next = new Set(prev);
      if (selected) next.add(path);
      else next.delete(path);
      return next;
    });
  }, []);

  const toggleSelection = useCallback((path: string) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedPaths(new Set());
  }, []);

  const toggleSelectAll = useCallback(() => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (visiblePaths.length > 0 && visiblePaths.every((path) => prev.has(path))) {
        visiblePaths.forEach((path) => next.delete(path));
      } else {
        visiblePaths.forEach((path) => next.add(path));
      }
      return next;
    });
  }, [visiblePaths]);

  const clearPress = useCallback(() => {
    const press = pressRef.current;
    if (press?.timerId != null) window.clearTimeout(press.timerId);
    pressRef.current = null;
  }, []);

  const stopAutoScroll = useCallback(() => {
    if (autoScrollFrameRef.current !== null) {
      window.cancelAnimationFrame(autoScrollFrameRef.current);
    }
    autoScrollFrameRef.current = null;
  }, []);

  const paintCardAt = useCallback(
    (clientX: number, clientY: number, selected: boolean) => {
      const container = containerRef.current;
      const drag = dragRef.current;
      if (!container || !drag) return;

      const rect = container.getBoundingClientRect();
      const x = Math.min(Math.max(clientX, rect.left + 1), rect.right - 1);
      const y = Math.min(Math.max(clientY, rect.top + 1), rect.bottom - 1);
      const card = document.elementFromPoint(x, y)?.closest(CARD_SELECTOR) as HTMLElement | null;
      if (!card || !container.contains(card)) return;

      const path = card.getAttribute("data-chord-sheet-path");
      if (!path || path === drag.lastPath) return;
      drag.lastPath = path;
      setPathSelected(path, selected);
    },
    [containerRef, setPathSelected]
  );

  const autoScrollStepRef = useRef<() => void>(() => undefined);

  const autoScrollStep = useCallback(() => {
    const container = containerRef.current;
    const drag = dragRef.current;
    if (!container || !drag) {
      autoScrollFrameRef.current = null;
      return;
    }

    const rect = container.getBoundingClientRect();
    let step = 0;
    if (drag.y < rect.top + AUTO_SCROLL_EDGE_PX) {
      const strength = (rect.top + AUTO_SCROLL_EDGE_PX - drag.y) / AUTO_SCROLL_EDGE_PX;
      step = -Math.min(AUTO_SCROLL_MAX_STEP_PX, Math.ceil(strength * AUTO_SCROLL_MAX_STEP_PX));
    } else if (drag.y > rect.bottom - AUTO_SCROLL_EDGE_PX) {
      const strength = (drag.y - (rect.bottom - AUTO_SCROLL_EDGE_PX)) / AUTO_SCROLL_EDGE_PX;
      step = Math.min(AUTO_SCROLL_MAX_STEP_PX, Math.ceil(strength * AUTO_SCROLL_MAX_STEP_PX));
    }

    if (step !== 0) {
      const before = container.scrollTop;
      container.scrollTop = before + step;
      if (container.scrollTop !== before) paintCardAt(drag.x, drag.y, drag.paintSelected);
    }

    autoScrollFrameRef.current = window.requestAnimationFrame(autoScrollStepRef.current);
  }, [containerRef, paintCardAt]);

  useEffect(() => {
    autoScrollStepRef.current = autoScrollStep;
  }, [autoScrollStep]);

  const beginDrag = useCallback(
    (pointerId: number, startPath: string, x: number, y: number, paintSelected: boolean) => {
      dragRef.current = { pointerId, paintSelected, x, y, lastPath: startPath };
      setIsDragSelecting(true);
      try {
        containerRef.current?.setPointerCapture(pointerId);
      } catch {
        // Synthetic pointers (tests) are not capturable.
      }
      stopAutoScroll();
      autoScrollFrameRef.current = window.requestAnimationFrame(autoScrollStep);
    },
    [autoScrollStep, containerRef, stopAutoScroll]
  );

  const endDrag = useCallback(
    (pointerId: number) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== pointerId) return;
      suppressClickRef.current = true;
      dragRef.current = null;
      setIsDragSelecting(false);
      stopAutoScroll();
      const container = containerRef.current;
      try {
        if (container?.hasPointerCapture(pointerId)) container.releasePointerCapture(pointerId);
      } catch {
        // Nothing to release when the pointer was never captured.
      }
    },
    [containerRef, stopAutoScroll]
  );

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      // Buttons inside a card (add-to-list, popovers) keep their own click.
      if (event.target instanceof Element && event.target.closest("button, a, input, textarea, select")) {
        return;
      }
      const path = cardPathFrom(event.target);
      if (!path) return;

      clearPress();
      suppressClickRef.current = false;
      const press: PressState = {
        pointerId: event.pointerId,
        path,
        startX: event.clientX,
        startY: event.clientY,
        wasSelected: selectedPaths.has(path),
        longPressFired: false,
        timerId: null,
      };
      pressRef.current = press;

      // A tap toggles in selection mode and opens the song otherwise; holding
      // a card starts a drag that paints the cards the finger crosses.
      const { pointerId, startX, startY } = event;
      press.timerId = window.setTimeout(() => {
        const current = pressRef.current;
        if (current !== press || current.longPressFired) return;
        current.longPressFired = true;
        current.timerId = null;
        suppressClickRef.current = true;
        if (!press.wasSelected) setPathSelected(path, true);
        beginDrag(pointerId, path, startX, startY, !press.wasSelected);
      }, LONG_PRESS_MS);
    },
    [beginDrag, clearPress, selectedPaths, setPathSelected]
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (drag) {
        if (event.pointerId !== drag.pointerId) return;
        drag.x = event.clientX;
        drag.y = event.clientY;
        paintCardAt(event.clientX, event.clientY, drag.paintSelected);
        if (event.cancelable) event.preventDefault();
        return;
      }

      const press = pressRef.current;
      if (!press || event.pointerId !== press.pointerId) return;
      const distance = Math.hypot(event.clientX - press.startX, event.clientY - press.startY);
      // Moving before the long-press timer fires means this is a scroll. In
      // selection mode a tap toggles and dragging still scrolls the list.
      if (distance >= MOVE_CANCEL_PX) clearPress();
    },
    [clearPress, paintCardAt]
  );

  const handlePointerEnd = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      clearPress();
      endDrag(event.pointerId);
    },
    [clearPress, endDrag]
  );

  const handleClickCapture = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  }, []);

  const handleContextMenu = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    // Long-press on touch also raises the context menu on some engines.
    event.preventDefault();
  }, []);

  // A long-press gesture is still tracked by the browser as a scroll until it
  // is prevented; only intercept touches once drag painting has actually begun.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const handleTouchMove = (event: TouchEvent) => {
      if (dragRef.current && event.cancelable) event.preventDefault();
    };
    container.addEventListener("touchmove", handleTouchMove, { passive: false });
    return () => container.removeEventListener("touchmove", handleTouchMove);
    // The list element only exists once there are cards to show.
  }, [containerRef, availablePaths.length, visiblePaths.length]);

  useEffect(
    () => () => {
      clearPress();
      stopAutoScroll();
    },
    [clearPress, stopAutoScroll]
  );

  return {
    selectedPaths,
    selectionMode,
    selectedCount,
    allSelected,
    isDragSelecting,
    toggleSelection,
    toggleSelectAll,
    clearSelection,
    containerHandlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerEnd,
      onPointerCancel: handlePointerEnd,
      onClickCapture: handleClickCapture,
      onContextMenu: handleContextMenu,
    },
  };
}
