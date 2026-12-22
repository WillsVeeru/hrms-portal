"use client";

import { createPortal } from "react-dom";
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

export type SelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

type CustomSelectProps = {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  menuClassName?: string;
  "aria-label"?: string;
};

type MenuPosition = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
};

export default function CustomSelect({
  options,
  value,
  defaultValue,
  onChange,
  name,
  required = false,
  disabled = false,
  placeholder = "Select an option",
  className = "",
  menuClassName = "",
  "aria-label": ariaLabel,
}: CustomSelectProps) {
  const id = useId();
  const [uncontrolledValue, setUncontrolledValue] = useState(
    defaultValue ?? options[0]?.value ?? "",
  );
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [invalid, setInvalid] = useState(false);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const searchText = useRef("");
  const searchTimeout = useRef<number | undefined>(undefined);
  const selectedValue = value ?? uncontrolledValue;
  const selectedOption = options.find((option) => option.value === selectedValue);
  const selectedIndex = options.findIndex((option) => option.value === selectedValue);
  const errorId = `${id}-error`;
  const menuId = `${id}-listbox`;

  const updatePosition = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const maxHeight = Math.min(256, window.innerHeight - 16);
    const estimatedHeight = Math.min(Math.max(options.length * 38 + 12, 48), maxHeight);
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= estimatedHeight + 8
        ? rect.bottom + 5
        : Math.max(8, rect.top - estimatedHeight - 5);
    const width = Math.min(rect.width, window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));

    setPosition({ top, left, width, maxHeight });
  }, [options.length]);

  function openMenu(initialIndex?: number) {
    if (disabled) return;
    const firstEnabled = options.findIndex((option) => !option.disabled);
    setActiveIndex(
      initialIndex ?? (selectedIndex >= 0 ? selectedIndex : Math.max(firstEnabled, 0)),
    );
    updatePosition();
    setOpen(true);
  }

  function closeMenu() {
    setOpen(false);
    setPosition(null);
  }

  function chooseOption(option: SelectOption) {
    if (option.disabled) return;
    setUncontrolledValue(option.value);
    setInvalid(false);
    onChange?.(option.value);
    closeMenu();
    triggerRef.current?.focus();
  }

  function moveActive(step: number) {
    if (!options.length) return;
    setActiveIndex((current) => {
      let next = current;
      for (let count = 0; count < options.length; count += 1) {
        next = (next + step + options.length) % options.length;
        if (!options[next].disabled) return next;
      }
      return current;
    });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openMenu();
      } else {
        moveActive(event.key === "ArrowDown" ? 1 : -1);
      }
      return;
    }

    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const step = event.key === "Home" ? 1 : -1;
      let index = event.key === "Home" ? 0 : options.length - 1;
      while (index >= 0 && index < options.length && options[index].disabled) {
        index += step;
      }
      if (index >= 0 && index < options.length) {
        setActiveIndex(index);
        if (!open) openMenu(index);
      }
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) {
        const option = options[activeIndex];
        if (option) chooseOption(option);
      } else {
        openMenu();
      }
      return;
    }

    if (event.key === "Escape" && open) {
      event.preventDefault();
      closeMenu();
      return;
    }

    if (event.key === "Tab") {
      closeMenu();
      return;
    }

    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      searchText.current += event.key.toLocaleLowerCase();
      window.clearTimeout(searchTimeout.current);
      searchTimeout.current = window.setTimeout(() => {
        searchText.current = "";
      }, 700);
      const match = options.findIndex(
        (option) =>
          !option.disabled && option.label.toLocaleLowerCase().startsWith(searchText.current),
      );
      if (match >= 0) {
        setActiveIndex(match);
        if (!open) openMenu(match);
      }
    }
  }

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
        setPosition(null);
      }
    }

    function handleViewportChange() {
      updatePosition();
    }

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (open) optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  useEffect(
    () => () => {
      window.clearTimeout(searchTimeout.current);
    },
    [],
  );

  const menu =
    open && position
      ? createPortal(
          <div
            ref={menuRef}
            id={menuId}
            className={`custom-select-menu ${menuClassName}`}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              top: position.top,
              left: position.left,
              width: position.width,
              maxHeight: position.maxHeight,
            }}
          >
            {options.length ? (
              options.map((option, index) => (
                <button
                  ref={(element) => {
                    optionRefs.current[index] = element;
                  }}
                  key={option.value}
                  id={`${menuId}-option-${index}`}
                  type="button"
                  tabIndex={-1}
                  role="option"
                  aria-selected={option.value === selectedValue}
                  disabled={option.disabled}
                  className={`custom-select-option${index === activeIndex ? " is-active" : ""}${option.value === selectedValue ? " is-selected" : ""}`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => chooseOption(option)}
                >
                  <span>{option.label}</span>
                  {option.value === selectedValue && (
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="m3 8 3.2 3.2L13 4.5" />
                    </svg>
                  )}
                </button>
              ))
            ) : (
              <div className="custom-select-empty">No options available</div>
            )}
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={rootRef} className={`custom-select ${className}`}>
      {name && (
        <select
          className="custom-select-native"
          name={name}
          value={selectedValue}
          required={required}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            setUncontrolledValue(event.target.value);
            onChange?.(event.target.value);
          }}
          onInvalid={(event) => {
            event.preventDefault();
            setInvalid(true);
            closeMenu();
            triggerRef.current?.focus();
          }}
        >
          <option value="" />
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
      )}
      <button
        ref={triggerRef}
        type="button"
        className="custom-select-trigger"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-activedescendant={
          open && options[activeIndex] ? `${menuId}-option-${activeIndex}` : undefined
        }
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined}
        disabled={disabled}
        onClick={() => (open ? closeMenu() : openMenu())}
        onKeyDown={handleKeyDown}
      >
        <span className={!selectedOption ? "custom-select-placeholder" : undefined}>
          {selectedOption?.label ?? placeholder}
        </span>
        <svg className="custom-select-chevron" viewBox="0 0 16 16" aria-hidden="true">
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>
      {invalid && (
        <span id={errorId} className="custom-select-error" role="alert">
          Please select an option.
        </span>
      )}
      {menu}
    </div>
  );
}
