"use client";

import { useId } from "react";
import { cn } from "@/lib/cn.js";
import { focusRing, input } from "@/lib/ui.js";
import { FaSearch, FaTimes } from "react-icons/fa";

export default function SearchField({
  value,
  onChange,
  onClear,
  onKeyDown,
  placeholder = "Search...",
  id,
  label = "Search",
  className = "",
}) {
  const generatedId = useId();
  const inputId = id || `search-${generatedId}`;
  const hasValue = Boolean(value);

  const handleKeyDown = (event) => {
    if (event.nativeEvent?.isComposing) return;
    onKeyDown?.(event);
  };

  const handleClear = () => {
    if (onClear) {
      onClear();
    } else {
      onChange?.({ target: { value: "" } });
    }
  };

  return (
    <search className={cn("block", className)}>
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <div className="relative">
        <FaSearch
          className="absolute start-4 top-1/2 -translate-y-1/2 text-subtle-foreground text-sm pointer-events-none"
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="search"
          value={value}
          onChange={onChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
          className={cn(input, hasValue && "pe-11", focusRing)}
        />
        {hasValue && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className={cn(
              "absolute end-1 top-1/2 -translate-y-1/2 min-h-11 min-w-11 flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition-colors cursor-pointer",
              focusRing
            )}
          >
            <FaTimes className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </search>
  );
}
