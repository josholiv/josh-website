import { useRef, useState } from 'preact/hooks';

const TOUCH_MS = 3000;

/** `tip(text)` returns the handlers that show `text` next to the pointer. */
export function useTooltip() {
  const [state, setState] = useState<{ text: string; x: number; y: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const hide = () => { clearTimeout(timer.current); setState(null); };
  // A finger "leaves" as soon as it lifts, so after a tap the text stays up for a moment.
  const leave = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return hide();
    clearTimeout(timer.current);
    timer.current = setTimeout(hide, TOUCH_MS);
  };
  const tip = (text: string) => {
    const show = (e: PointerEvent) => { clearTimeout(timer.current); setState({ text, x: e.clientX, y: e.clientY }); };
    return { onPointerEnter: show, onPointerMove: show, onPointerDown: show, onPointerLeave: leave, onPointerCancel: hide };
  };
  const flip = state !== null && state.x > window.innerWidth - 240;
  const tooltip = state && (
    <div
      class="tooltip"
      style={{ top: `${Math.max(8, state.y - 44)}px`, ...(flip ? { right: `${window.innerWidth - state.x + 12}px` } : { left: `${state.x + 12}px` }) }}
    >
      {state.text}
    </div>
  );
  return { tip, tooltip, hide };
}
