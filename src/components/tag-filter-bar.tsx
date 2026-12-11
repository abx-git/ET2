"use client";

import { AlarmClock, CalendarDays, ListFilter, Palette, Tag, X } from "lucide-react";
import { useMemo } from "react";

import {
  cardColorLabel,
  cardColorSwatchClass,
  collectColorsFromForest,
  collectScheduleKindsFromForest,
  colorsAvailableForFilter,
  SCHEDULE_FILTER_LABELS,
  scheduleKindsAvailableForFilter,
  type ScheduleFilterKind,
} from "@/lib/board-filters";
import type { CardColorId } from "@/lib/card-color";
import {
  collectFilterMatchingCards,
  hasActiveFacetFilters,
} from "@/lib/filter-results";
import {
  collectAllTagsFromForest,
  filterTagState,
  tagsForFilterBar,
  type FilterTagState,
} from "@/lib/task-tags";
import { useTaskTreeStore } from "@/store/task-tree-store";

type TagFilterBarProps = {
  onOpenResults: () => void;
};

const chipBase = "et2-chip";

export function TagFilterBar({ onOpenResults }: TagFilterBarProps) {
  const roots = useTaskTreeStore((s) => s.roots);
  const completedTag = useTaskTreeStore((s) => s.completedTag);
  const filterTags = useTaskTreeStore((s) => s.filterTags);
  const filterExcludeTags = useTaskTreeStore((s) => s.filterExcludeTags);
  const cycleFilterTag = useTaskTreeStore((s) => s.cycleFilterTag);
  const filterColors = useTaskTreeStore((s) => s.filterColors);
  const addFilterColor = useTaskTreeStore((s) => s.addFilterColor);
  const removeFilterColor = useTaskTreeStore((s) => s.removeFilterColor);
  const filterScheduleKinds = useTaskTreeStore((s) => s.filterScheduleKinds);
  const addFilterScheduleKind = useTaskTreeStore((s) => s.addFilterScheduleKind);
  const removeFilterScheduleKind = useTaskTreeStore((s) => s.removeFilterScheduleKind);
  const filterCombineMode = useTaskTreeStore((s) => s.filterCombineMode);
  const setFilterCombineMode = useTaskTreeStore((s) => s.setFilterCombineMode);
  const clearBoardFilters = useTaskTreeStore((s) => s.clearBoardFilters);

  const allTags = useMemo(() => collectAllTagsFromForest(roots), [roots]);
  const displayTags = useMemo(
    () => tagsForFilterBar(allTags, filterTags, filterExcludeTags),
    [allTags, filterTags, filterExcludeTags],
  );

  const allColors = useMemo(() => collectColorsFromForest(roots), [roots]);
  const availableColors = useMemo(
    () => colorsAvailableForFilter(allColors, filterColors),
    [allColors, filterColors],
  );

  const allScheduleKinds = useMemo(() => collectScheduleKindsFromForest(roots), [roots]);
  const availableScheduleKinds = useMemo(
    () => scheduleKindsAvailableForFilter(allScheduleKinds, filterScheduleKinds),
    [allScheduleKinds, filterScheduleKinds],
  );

  const hasTagFilters = displayTags.length > 0;
  const hasColorFilters = allColors.length > 0 || filterColors.length > 0;
  const hasScheduleFilters = allScheduleKinds.length > 0 || filterScheduleKinds.length > 0;
  const hasAnyActiveFilter = hasActiveFacetFilters({
    filterTags,
    filterExcludeTags,
    filterColors,
    filterScheduleKinds,
  });

  const filterHitCount = useMemo(() => {
    if (!hasAnyActiveFilter) return 0;
    return collectFilterMatchingCards(roots, {
      filterTags,
      filterExcludeTags,
      filterColors,
      filterScheduleKinds,
      filterCombineMode,
      completedTag,
      includeDone: true,
    }).length;
  }, [
    hasAnyActiveFilter,
    roots,
    filterTags,
    filterExcludeTags,
    filterColors,
    filterScheduleKinds,
    filterCombineMode,
    completedTag,
  ]);

  return (
    <div className="et2-filter-rail sm:px-4" role="group" aria-label="Filter und Termine">
      <button
        type="button"
        onClick={onOpenResults}
        className="et2-chip et2-btn-accent shrink-0 gap-1.5 px-2.5 py-1"
        title={
          hasAnyActiveFilter
            ? "Trefferliste zum aktuellen Filter öffnen"
            : "Alle Fälligkeiten und Erinnerungen anzeigen"
        }
      >
        {hasAnyActiveFilter ? (
          <ListFilter className="h-3.5 w-3.5 shrink-0" aria-hidden />
        ) : (
          <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden />
        )}
        {hasAnyActiveFilter ? `Treffer (${filterHitCount})` : "Termine"}
      </button>

      <div className="et2-segmented" role="group" aria-label="Filter-Verknüpfung">
        <button
          type="button"
          onClick={() => setFilterCombineMode("and")}
          className={[
            "et2-segment min-w-7 justify-center px-1.5 text-sm",
            filterCombineMode === "and" ? "et2-segment-active" : "",
          ].join(" ")}
          aria-pressed={filterCombineMode === "and"}
          aria-label="UND: alle Filterkriterien müssen erfüllt sein"
          title="UND — alle Filterkriterien müssen erfüllt sein"
        >
          <span aria-hidden>∧</span>
        </button>
        <button
          type="button"
          onClick={() => setFilterCombineMode("or")}
          className={[
            "et2-segment min-w-7 justify-center px-1.5 text-sm",
            filterCombineMode === "or" ? "et2-segment-active" : "",
          ].join(" ")}
          aria-pressed={filterCombineMode === "or"}
          aria-label="ODER: mindestens ein Filterkriterium muss erfüllt sein"
          title="ODER — mindestens ein Filterkriterium muss erfüllt sein"
        >
          <span aria-hidden>∨</span>
        </button>
      </div>

      {hasScheduleFilters ? (
        <>
          <span className="et2-eyebrow inline-flex items-center gap-1">
            <AlarmClock className="h-3 w-3" aria-hidden />
            Zeit
          </span>
          {filterScheduleKinds.map((kind) => (
            <ScheduleFilterChip
              key={kind}
              kind={kind}
              active
              onClick={() => removeFilterScheduleKind(kind)}
            />
          ))}
          {availableScheduleKinds.map((kind) => (
            <ScheduleFilterChip
              key={kind}
              kind={kind}
              onClick={() => addFilterScheduleKind(kind)}
            />
          ))}
        </>
      ) : null}

      {hasColorFilters ? (
        <>
          <span className="et2-eyebrow inline-flex items-center gap-1">
            <Palette className="h-3 w-3" aria-hidden />
            Farben
          </span>
          {filterColors.map((color) => (
            <ColorFilterChip
              key={color}
              color={color}
              active
              onClick={() => removeFilterColor(color)}
            />
          ))}
          {availableColors.map((color) => (
            <ColorFilterChip
              key={color}
              color={color}
              onClick={() => addFilterColor(color)}
            />
          ))}
        </>
      ) : null}

      {hasTagFilters ? (
        <>
          <span className="et2-eyebrow inline-flex items-center gap-1">
            <Tag className="h-3 w-3" aria-hidden />
            Tags
          </span>
          {displayTags.map((t) => {
            const state = filterTagState(t, filterTags, filterExcludeTags);
            return (
              <TagFilterChip
                key={t}
                tag={t}
                state={state}
                onClick={() => cycleFilterTag(t)}
              />
            );
          })}
        </>
      ) : null}

      {hasAnyActiveFilter ? (
        <button
          type="button"
          onClick={() => clearBoardFilters()}
          className="ml-1 text-[11px] text-[var(--muted)] underline-offset-2 hover:text-[var(--text)] hover:underline"
        >
          Alle Filter löschen
        </button>
      ) : null}
    </div>
  );
}

function tagFilterTitle(tag: string, state: FilterTagState): string {
  if (state === "include") {
    return `„${tag}“ eingeschlossen — Klick: ausschließen`;
  }
  if (state === "exclude") {
    return `„${tag}“ ausgeschlossen (NOT) — Klick: neutral`;
  }
  return `„${tag}“ nicht berücksichtigt — Klick: einschließen`;
}

function TagFilterChip({
  tag,
  state,
  onClick,
}: {
  tag: string;
  state: FilterTagState;
  onClick: () => void;
}) {
  const stateClass =
    state === "include"
      ? "et2-chip-active ring-2 ring-[var(--accent-soft)]"
      : state === "exclude"
        ? "border-rose-400/80 bg-rose-50 text-rose-900 ring-2 ring-rose-200/80"
        : "et2-chip-ghost text-[var(--muted)]";

  return (
    <button
      type="button"
      onClick={onClick}
      className={[chipBase, "gap-0.5 transition", stateClass].join(" ")}
      title={tagFilterTitle(tag, state)}
      aria-label={tagFilterTitle(tag, state)}
      aria-pressed={state !== "neutral"}
      data-filter-state={state}
    >
      {state === "include" ? (
        <span className="font-semibold" aria-hidden>
          +
        </span>
      ) : null}
      {state === "exclude" ? (
        <span className="font-semibold" aria-hidden>
          ¬
        </span>
      ) : null}
      <span className={state === "exclude" ? "line-through decoration-rose-700/80" : undefined}>
        {tag}
      </span>
    </button>
  );
}

function ScheduleFilterChip({
  kind,
  active,
  onClick,
}: {
  kind: ScheduleFilterKind;
  active?: boolean;
  onClick: () => void;
}) {
  const label = SCHEDULE_FILTER_LABELS[kind];
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        chipBase,
        "gap-0.5 transition",
        active ? "et2-chip-active" : "et2-chip-ghost",
      ].join(" ")}
      title={active ? "Filter entfernen" : `Nach „${label}“ filtern`}
      aria-label={active ? `Filter „${label}“ entfernen` : `Nach „${label}“ filtern`}
    >
      {label}
      {active ? <X className="h-3 w-3 opacity-70" aria-hidden /> : null}
    </button>
  );
}

function ColorFilterChip({
  color,
  active,
  onClick,
}: {
  color: CardColorId;
  active?: boolean;
  onClick: () => void;
}) {
  const label = cardColorLabel(color);
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "et2-color-dot",
        cardColorSwatchClass(color),
        active ? "et2-color-dot-active" : "",
      ].join(" ")}
      title={active ? "Filter entfernen" : `Nach Farbe „${label}“ filtern`}
      aria-label={active ? `Farbfilter „${label}“ entfernen` : `Nach Farbe „${label}“ filtern`}
      aria-pressed={active}
    >
      {active ? (
        <X className="h-2.5 w-2.5 text-white drop-shadow-[0_0_1px_rgba(0,0,0,0.85)]" aria-hidden />
      ) : null}
    </button>
  );
}
