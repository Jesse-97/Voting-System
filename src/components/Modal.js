import React, { useEffect, useRef } from "react";
import { CloseIcon } from "./Icons.js";

const isTopmost = (el) => {
  const panels = document.querySelectorAll(".modal-panel");
  return panels[panels.length - 1] === el;
};

export default function Modal({ title, onClose, children, footer, size = "md", labelledBy }) {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const panel = panelRef.current;
    const previouslyFocused = document.activeElement;
    const onKey = (e) => {
      if (!isTopmost(panel)) return;
      if (e.key === "Escape") {
        onCloseRef.current();
      } else if (e.key === "Tab") {
        const focusable = [...panel.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")].filter(
          (el) => !el.disabled && el.offsetParent !== null
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("modal-open");
    const preferred = panel.querySelector("[data-autofocus]");
    (preferred || panel).focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      if (document.querySelectorAll(".modal-panel").length <= 1) document.body.classList.remove("modal-open");
      previouslyFocused?.focus?.();
    };
  }, []);

  return (
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onCloseRef.current()}>
      <div ref={panelRef} className={`modal-panel modal-${size}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy || (title ? "modal-title" : undefined)} tabIndex={-1}>
        <header className={`modal-header ${title ? "" : "no-title"}`}>
          {title && <h2 id="modal-title">{title}</h2>}
          <button className="icon-button modal-close" onClick={() => onCloseRef.current()} aria-label="Close">
            <CloseIcon size={16} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-footer">{footer}</footer>}
      </div>
    </div>
  );
}
