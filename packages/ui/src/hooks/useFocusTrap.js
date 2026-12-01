import { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'button:not([disabled])',
  'iframe',
  '[tabindex]:not([tabindex="-1"])'
].join(', ');

export function useFocusTrap({
  isActive = true,
  containerRef,
  onClose,
  initialFocusRef = null,
  returnFocus = true,
  closeOnEsc = true
}) {
  const previouslyFocusedRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const closeOnEscRef = useRef(closeOnEsc);
  const initialFocusRefRef = useRef(initialFocusRef);
  const returnFocusRef = useRef(returnFocus);

  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => { closeOnEscRef.current = closeOnEsc; }, [closeOnEsc]);
  useEffect(() => { initialFocusRefRef.current = initialFocusRef; }, [initialFocusRef]);
  useEffect(() => { returnFocusRef.current = returnFocus; }, [returnFocus]);

  useEffect(() => {
    if (!isActive) return undefined;

    if (!previouslyFocusedRef.current && typeof document !== 'undefined') {
      const activeEl = document.activeElement;
      if (activeEl && (!containerRef?.current || !containerRef.current.contains(activeEl))) {
        previouslyFocusedRef.current = activeEl;
      }
    }

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = setTimeout(() => {
      if (!containerRef?.current) return;
      const initRef = initialFocusRefRef.current;
      if (initRef?.current?.focus) {
        initRef.current.focus();
        return;
      }
      if (document.activeElement && containerRef.current.contains(document.activeElement) && document.activeElement !== containerRef.current) {
        return;
      }
      const focusables = Array.from(containerRef.current.querySelectorAll(FOCUSABLE_SELECTOR))
        .filter(el => el.offsetParent !== null || el.getClientRects().length > 0);
      if (focusables.length > 0) focusables[0].focus();
      else {
        containerRef.current.setAttribute('tabindex', '-1');
        containerRef.current.focus();
      }
    }, 20);

    function onKeyDown(e) {
      if (closeOnEscRef.current && e.key === 'Escape' && onCloseRef.current) {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && containerRef?.current) {
        const focusables = Array.from(containerRef.current.querySelectorAll(FOCUSABLE_SELECTOR))
          .filter(el => el.offsetParent !== null || el.getClientRects().length > 0);
        if (!focusables.length) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !containerRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !containerRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = originalOverflow;
      if (returnFocusRef.current && previouslyFocusedRef.current?.focus) {
        previouslyFocusedRef.current.focus();
      }
      previouslyFocusedRef.current = null;
    };
  }, [isActive, containerRef]);
}

export default useFocusTrap;
