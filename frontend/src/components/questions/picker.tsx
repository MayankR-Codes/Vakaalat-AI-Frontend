import { useId, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronDown, Search, type LucideIcon } from "lucide-react";

export function Picker<T extends string>({
  label,
  options,
  value,
  onChange,
  icon: Icon,
  searchable = false,
}: {
  label: string;
  options: Record<T, string>;
  value: T;
  onChange: (next: T) => void;
  icon: LucideIcon;
  searchable?: boolean;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const keys = Object.keys(options) as T[];
  const filtered = keys.filter((key) => {
    const aliases = key === "BNSA" ? " Bharatiya Sakshya Adhiniyam BNSA" : "";
    return (options[key] + aliases)
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  });

  function show() {
    setQuery("");
    setActive(keys.indexOf(value));
    setOpen(true);
  }
  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  function select(key: T) {
    onChange(key);
    close();
  }

  useLayoutEffect(() => {
    if (!open) return;
    const menu = popup.current!;
    const button = trigger.current!;
    const viewport = window.visualViewport;
    // Fixed positioning escapes the desktop panel's scroll boundary.
    function place() {
      const rect = button.getBoundingClientRect();
      menu.style.setProperty("--picker-width", rect.width + "px");
      const top = viewport?.offsetTop ?? 0;
      const left = viewport?.offsetLeft ?? 0;
      const bottom = top + (viewport?.height ?? innerHeight);
      const right = left + (viewport?.width ?? innerWidth);
      const below = bottom - rect.bottom - 20;
      const above = rect.top - top - 20;
      const up = below < (searchable ? 320 : 150) && above > below;
      menu.style.maxHeight =
        Math.min(320, Math.max(0, up ? above : below)) + "px";
      menu.style.maxWidth = right - left - 24 + "px";
      menu.style.left =
        Math.max(
          left + 12,
          Math.min(rect.left, right - menu.offsetWidth - 12),
        ) + "px";
      menu.style.top = up ? "auto" : rect.bottom + 8 + "px";
      menu.style.bottom = up ? innerHeight - rect.top + 8 + "px" : "auto";
    }
    function outside(event: PointerEvent) {
      if (!button.parentElement?.contains(event.target as Node)) setOpen(false);
    }
    function scroll(event: Event) {
      if (!menu.contains(event.target as Node)) place();
    }
    place();
    menu
      .querySelector<HTMLElement>('input, [role="listbox"]')
      ?.focus({ preventScroll: true });
    document.addEventListener("pointerdown", outside);
    document.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", place);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", place);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
    };
  }, [open, searchable]);

  useLayoutEffect(() => {
    const list = popup.current?.querySelector<HTMLElement>('[role="listbox"]');
    const item = list?.children[active] as HTMLElement | undefined;
    if (!list || !item) return;
    if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    else if (
      item.offsetTop + item.offsetHeight >
      list.scrollTop + list.clientHeight
    )
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
  }, [open, active, query]);

  const activeId = filtered.length ? id + "-" + active : undefined;
  return (
    <div
      className="picker"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="picker-button"
        aria-label={label + ", " + options[value]}
        title={options[value]}
        aria-haspopup={searchable ? "dialog" : "listbox"}
        aria-expanded={open}
        aria-controls={open ? (searchable ? id + "-popup" : id) : undefined}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            show();
          }
        }}
      >
        <Icon />
        <span>{options[value]}</span>
        <ChevronDown />
      </button>
      {open && (
        <div
          ref={popup}
          className="picker-popup"
          id={id + "-popup"}
          role={searchable ? "dialog" : undefined}
          aria-label={searchable ? label : undefined}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Escape") close();
            else if (e.key === "Enter") {
              if (filtered.length) select(filtered[active]);
            } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              if (filtered.length)
                setActive(
                  (active +
                    (e.key === "ArrowDown" ? 1 : -1) +
                    filtered.length) %
                    filtered.length,
                );
            } else if (!searchable && (e.key === "Home" || e.key === "End")) {
              setActive(e.key === "Home" ? 0 : filtered.length - 1);
            } else if (!searchable && e.key === " ") select(filtered[active]);
            else return;
            e.preventDefault();
          }}
        >
          {searchable && (
            <div className="picker-search">
              <Search />
              <input
                role="combobox"
                aria-label="Search Acts"
                placeholder="Search Acts"
                aria-controls={id}
                aria-expanded="true"
                aria-autocomplete="list"
                aria-activedescendant={activeId}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
              />
            </div>
          )}
          <div
            role="listbox"
            aria-label={label}
            id={id}
            tabIndex={searchable ? undefined : -1}
            aria-activedescendant={searchable ? undefined : activeId}
            onMouseDown={(e) => e.preventDefault()}
          >
            {filtered.map((key, i) => (
              <div
                role="option"
                key={key}
                id={id + "-" + i}
                aria-selected={key === value}
                data-active={i === active}
                onClick={() => select(key)}
              >
                {options[key]}
                {key === value && <Check />}
              </div>
            ))}
          </div>
          {!filtered.length && <small role="status">No Acts found</small>}
        </div>
      )}
    </div>
  );
}
