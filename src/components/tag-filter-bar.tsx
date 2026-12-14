"use client";

import {
  AlarmClock,
  Bell,
  CalendarDays,
  ListFilter,
  Palette,
  Tag,
  X,
} from "lucide-react";
import { useMemo, type ReactNode } from "react";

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

function FilterCluster({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="et2-filter-cluster" role="group" aria-label={label}>
      <span className="et2-filter-cluster-icon" aria-hidden>
        {icon}
      </span>
      {children}
    </div>
  );
}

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
    <div className="et2-filter-rail sm:px-4" role="toolbar" aria-label="Filter">
      <div className="et2-filter-rail-primary">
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

        <div
          className="et2-segmented et2-filter-combine"
          role="group"
          aria-label="Kriterien verknüpfen: Und erfordert alle aktiven Filter, Oder reicht eines"
        >
          <button
            type="button"
            onClick={() => setFilterCombineMode("and")}
            className={[
              "et2-segment",
              filterCombineMode === "and" ? "et2-segment-active" : "",
            ].join(" ")}
            aria-pressed={filterCombineMode === "and"}
            title="Und — jede aktive Bedingung muss zutreffen"
          >
            Und
          </button>
          <button
            type="button"
            onClick={() => setFilterCombineMode("or")}
            className={[
              "et2-segment",
              filterCombineMode === "or" ? "et2-segment-active" : "",
            ].join(" ")}
            aria-pressed={filterCombineMode === "or"}
            title="Oder — mindestens eine aktive Bedingung reicht"
          >
            Oder
          </button>
        </div>
      </div>

      {hasScheduleFilters ? (
        <FilterCluster icon={<AlarmClock className="h-3.5 w-3.5" />} label="Zeit und Termine">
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
        </FilterCluster>
      ) : null}

      {hasColorFilters ? (
        <FilterCluster icon={<Palette className="h-3.5 w-3.5" />} label="Kartenfarben">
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
        </FilterCluster>
      ) : null}

      {hasTagFilters ? (
        <FilterCluster icon={<Tag className="h-3.5 w-3.5" />} label="Tags">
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
        </FilterCluster>
      ) : null}

      {hasAnyActiveFilter ? (
        <button
          type="button"
          onClick={() => clearBoardFilters()}
          className="et2-icon-btn h-7 w-7 shrink-0 text-[var(--muted)] hover:text-[var(--text)]"
          title="Alle Filter löschen"
          aria-label="Alle Filter löschen"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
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

const SCHEDULE_ICONS: Record<ScheduleFilterKind, typeof CalendarDays> = {
  due: CalendarDays,
  reminder: Bell,
};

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
  const Icon = SCHEDULE_ICONS[kind];
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        chipBase,
        "gap-1 px-1.5 py-1 transition",
        active ? "et2-chip-active" : "et2-chip-ghost",
      ].join(" ")}
      title={active ? `„${label}“ entfernen` : `Nach „${label}“ filtern`}
      aria-label={active ? `Filter „${label}“ entfernen` : `Nach „${label}“ filtern`}
      aria-pressed={active}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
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