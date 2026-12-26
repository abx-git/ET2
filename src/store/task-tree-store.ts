import { create } from "zustand";
import { temporal } from "zundo";

import { contextChildren, contextIdForRevealingNode } from "@/lib/board-context";
import {
  flattenCanvasVisibleNodes,
  type CanvasVisibleNode,
} from "@/lib/canvas-visible-nodes";
import {
  DEFAULT_PANE_CONTEXTS,
  normalizePaneContexts,
  type BoardPaneId,
  type PaneContexts,
} from "@/lib/board-pane";
import {
  collectSubtreeNodeIds,
  detachNodeById,
  findDirectParentId,
  findNodeById,
  getSiblingsList,
  insertUnderParent,
  replaceChildrenUnderParent,
  replaceNodeById,
  normalizePathIds,
  pathFromRootToNode,
  pathIdsAfterNodeMove,
  translateNodesBy,
  updateNodeFields,
} from "@/lib/tree-utils";
import { DEFAULT_CARD_FIELD_VISIBILITY, mergeCardFieldVisibility, type CardFieldVisibility } from "@/lib/card-field-visibility";
import { compactColumnTitleOverrides } from "@/lib/column-titles";
import {
  applyForestDrop,
  findNodeForestLocation,
  insertIntoForest,
  type ForestDropTarget,
  type UnifiedDragDrop,
} from "@/lib/clipboard-dnd";
import {
  applyContextListDrop,
  insertNodeIntoContextList,
  type ContextListDrop,
} from "@/lib/context-list-dnd";
import { applyOutlineDrop, insertNodeIntoOutline, type OutlineDrop } from "@/lib/outline-dnd";
import { convertCardToNoteInForest } from "@/lib/note-merge";
import { refreshCalculatedEffortsInTree } from "@/lib/task-effort";
import { collectAllNodeIds, generateUniqueTaskId, generateUniqueTaskIdFromTaken } from "@/lib/task-id";
import { remapTaskNodeForest, remapTaskNodeForestWithIdMap, remapTaskNodeIds } from "@/lib/task-tree-json";
import {
  collapsedIdsAfterBoardDepthAction,
  defaultBoardCollapsedIds,
} from "@/lib/tree-depth-collapse";
import type { CardInteractionMode } from "@/lib/card-expand";
import {
  collapsedIdsHidingKeyboardNest,
  isCardVisibleInListContext,
  moveCardWithKeyboard as applyKeyboardCardMove,
  type CardNavDirection,
} from "@/lib/card-keyboard-nav";
import {
  defaultColorForNewCard,
  parseFilterColors,
  parseFilterCombineMode,
  parseScheduleFilterKinds,
  type FilterCombineMode,
  type ScheduleFilterKind,
} from "@/lib/board-filters";
import type { CardColorId } from "@/lib/card-color";
import {
  DEFAULT_NOTE_ACCENT,
  parseNoteAccent,
  type NoteAccentId,
} from "@/lib/note-accent";
import {
  DEFAULT_COMPLETED_TAG,
  defaultTagsForNewCard,
  normalizeCompletedTag,
  normalizeTagLabel,
  renameTagInForest,
  tagKey,
} from "@/lib/task-tags";
import type { NoteEditableFields, TaskCardEditableFields, TaskNode } from "@/types/task-node";
import type { TaskRelation, TaskRelationType } from "@/types/task-relation";
import type { SymbolType } from "@/lib/diagram-symbol";
import { createBlankCardNode, createBlankNoteNode, createBlankSymbolNode } from "@/lib/tree-node-kind";
import {
  canConnectSiblings,
  createRelationId,
  sanitizeRelations,
} from "@/lib/task-relations";
import {
  ensureCanvasLayout,
  layoutVisibleCanvasNodes,
  nodeHasCanvasPosition,
  replaceSiblingsInForest,
} from "@/lib/canvas-layout";
import { taskCardRect } from "@/lib/connector-geometry";
import {
  offsetMermaidImport,
  parseMermaidToCanvas,
  remapMermaidImport,
} from "@/lib/canvas-mermaid";
import {
  DEFAULT_CANVAS_VIEWPORT,
  snapToGrid,
  type CanvasViewport,
} from "@/lib/canvas-viewport";
import type { CanvasGroup } from "@/lib/canvas-group";
import { defaultGroupColor, parseCanvasGroupsMap, parseGroupColor } from "@/lib/canvas-group";
import { applyGeometryPatches, computeAlignPatches, type AlignMode } from "@/lib/element-align";
import { duplicateCanvasNodes } from "@/lib/canvas-duplicate";
import { copyNodeToContext, moveNodeToContext } from "@/lib/split-pane-transfer";
import {
  computeCanvasZIndexPatches,
  type CanvasZAction,
} from "@/lib/canvas-stack";
import {
  DEFAULT_APPEARANCE,
  normalizeAppearance,
  type BoardAppearance,
} from "@/lib/board-appearance";
import { writeLightModeEnabled } from "@/lib/light-mode";

/** Felder, die in der Undo-/Redo-Historie liegen (persistierter Board-Stand, ohne Drill-Kontext). */
export type BoardHistorySlice = {
  roots: TaskNode[];
  clipboardRoots: TaskNode[];
  pathIds: string[];
  collapsedIds: string[];
  cardCollapsedIds: string[];
  cardInteractionMode: CardInteractionMode;
  hideCompletedTasks: boolean;
  completedTag: string;
  filterTags: string[];
  filterExcludeTags: string[];
  filterColors: CardColorId[];
  filterScheduleKinds: ScheduleFilterKind[];
  filterCombineMode: FilterCombineMode;
  cardFieldVisibility: CardFieldVisibility;
  effortOnTasksEnabled: boolean;
  noteAccentColor: NoteAccentId;
  columnTitleOverrides: Record<number, string>;
  relations: TaskRelation[];
  appearance: BoardAppearance;
  canvasGroups: Record<string, CanvasGroup[]>;
};

export type BoardViewMode = "list" | "canvas" | "presentation";

export type BoardImportReplacePayload = {
  roots: TaskNode[];
  pathIds: string[];
  collapsedIds?: string[];
  cardCollapsedIds?: string[];
  cardInteractionMode?: CardInteractionMode;
  columnTitleOverrides: Record<number, string>;
  hideCompletedTasks?: boolean;
  completedTag?: string;
  filterTags?: string[];
  filterExcludeTags?: string[];
  filterColors?: CardColorId[];
  filterScheduleKinds?: ScheduleFilterKind[];
  filterCombineMode?: FilterCombineMode;
  cardFieldVisibility?: CardFieldVisibility;
  effortOnTasksEnabled?: boolean;
  noteAccentColor?: NoteAccentId;
  clipboardRoots?: TaskNode[];
  relations?: TaskRelation[];
  appearance?: BoardAppearance;
  canvasGroups?: Record<string, CanvasGroup[]>;
};

function partializeBoardHistory(state: TaskTreeState): BoardHistorySlice {
  return {
    roots: state.roots,
    clipboardRoots: state.clipboardRoots,
    pathIds: state.pathIds,
    collapsedIds: state.collapsedIds,
    cardCollapsedIds: state.cardCollapsedIds,
    cardInteractionMode: state.cardInteractionMode,
    hideCompletedTasks: state.hideCompletedTasks,
    completedTag: state.completedTag,
    filterTags: state.filterTags,
    filterExcludeTags: state.filterExcludeTags,
    filterColors: state.filterColors,
    filterScheduleKinds: state.filterScheduleKinds,
    filterCombineMode: state.filterCombineMode,
    cardFieldVisibility: state.cardFieldVisibility,
    effortOnTasksEnabled: state.effortOnTasksEnabled,
    noteAccentColor: state.noteAccentColor,
    columnTitleOverrides: state.columnTitleOverrides,
    relations: state.relations,
    appearance: state.appearance,
    canvasGroups: state.canvasGroups,
  };
}

function boardHistoryEqual(a: BoardHistorySlice, b: BoardHistorySlice): boolean {
  return (
    a.roots === b.roots &&
    a.clipboardRoots === b.clipboardRoots &&
    a.pathIds === b.pathIds &&
    a.collapsedIds === b.collapsedIds &&
    a.cardCollapsedIds === b.cardCollapsedIds &&
    a.cardInteractionMode === b.cardInteractionMode &&
    a.hideCompletedTasks === b.hideCompletedTasks &&
    a.completedTag === b.completedTag &&
    a.filterTags === b.filterTags &&
    a.filterExcludeTags === b.filterExcludeTags &&
    a.filterColors === b.filterColors &&
    a.filterScheduleKinds === b.filterScheduleKinds &&
    a.filterCombineMode === b.filterCombineMode &&
    a.cardFieldVisibility === b.cardFieldVisibility &&
    a.effortOnTasksEnabled === b.effortOnTasksEnabled &&
    a.noteAccentColor === b.noteAccentColor &&
    a.columnTitleOverrides === b.columnTitleOverrides &&
    a.relations === b.relations &&
    a.appearance === b.appearance &&
    a.canvasGroups === b.canvasGroups
  );
}

function normalizeFilterTagList(tags: string[]): string[] {
  return tags
    .map((t) => normalizeTagLabel(t))
    .filter(Boolean)
    .filter((t, i, arr) => arr.findIndex((x) => tagKey(x) === tagKey(t)) === i);
}

export interface TaskTreeState {
  roots: TaskNode[];
  /** Zwischenablage: abgelegte Teilbäume (Spezial-Ast, persistiert wie Board-Wurzeln). */
  clipboardRoots: TaskNode[];
  /** Persistierter Pfad (DnD/Import); keine UI-Hervorhebung mehr. */
  pathIds: string[];
  /** Eingeklappte Knoten-IDs in der Struktur-Leiste (Kinder ausgeblendet). */
  collapsedIds: string[];
  toggleNodeCollapsed: (nodeId: string) => void;
  /** Struktur-Leiste: auf `visibleLevels` Ebenen zu-/aufklappen (`null` = alles öffnen). */
  applyBoardDepthInView: (visibleLevels: number | null) => void;

  /**
   * Eingeklappte Knoten-IDs in der Kartenansicht (unabhängig von der Struktur-Leiste).
   * Nur im Modus `expand` sichtbar als verschachtelte Listen.
   */
  cardCollapsedIds: string[];
  toggleCardCollapsed: (nodeId: string) => void;
  /** Kartenansicht: auf `visibleLevels` Ebenen zu-/aufklappen (`null` = alles öffnen). */
  applyCardDepthInView: (visibleLevels: number | null) => void;
  /**
   * `navigate` = Doppelklick/Icon springt in den Ast (Drill);
   * `expand` = Ast lokal aufklappen (mehrere Äste gleichzeitig sichtbar).
   */
  cardInteractionMode: CardInteractionMode;
  setCardInteractionMode: (mode: CardInteractionMode) => void;

  /** Erledigte Karten in Spaltenansicht ausblenden (nur Anzeige). */
  hideCompletedTasks: boolean;
  setHideCompletedTasks: (hide: boolean) => void;

  /** Tag-Name, der eine Karte als erledigt markiert (Groß-/Kleinschreibung egal). */
  completedTag: string;
  setCompletedTag: (tag: string) => void;

  /**
   * Tag-Filter inklusiv (jedes Tag ein Kriterium; Verknüpfung per filterCombineMode).
   * Zusammen mit `filterExcludeTags`; neutrale Tags fehlen in beiden Listen.
   */
  filterTags: string[];
  setFilterTags: (tags: string[]) => void;
  addFilterTag: (tag: string) => void;
  removeFilterTag: (tag: string) => void;
  /** Tag-Filter exklusiv (NOT — Karte darf das Tag nicht haben). */
  filterExcludeTags: string[];
  setFilterExcludeTags: (tags: string[]) => void;
  addFilterExcludeTag: (tag: string) => void;
  removeFilterExcludeTag: (tag: string) => void;
  /** Tag-Filterzustand: neutral → inklusiv → exklusiv → neutral. */
  cycleFilterTag: (tag: string) => void;
  /** Farbfilter: jede Farbe ist ein eigenes Kriterium. */
  filterColors: CardColorId[];
  setFilterColors: (colors: CardColorId[]) => void;
  addFilterColor: (color: CardColorId) => void;
  removeFilterColor: (color: CardColorId) => void;
  /** Terminfilter: Fälligkeit / Erinnerung je als eigenes Kriterium. */
  filterScheduleKinds: ScheduleFilterKind[];
  setFilterScheduleKinds: (kinds: ScheduleFilterKind[]) => void;
  addFilterScheduleKind: (kind: ScheduleFilterKind) => void;
  removeFilterScheduleKind: (kind: ScheduleFilterKind) => void;
  /**
   * Verknüpfung der Filterkriterien (Tag-Gruppe, jede Farbe, jede Terminart).
   * `and` = alle Kriterien müssen erfüllt sein; `or` = mindestens eines reicht.
   */
  filterCombineMode: FilterCombineMode;
  setFilterCombineMode: (mode: FilterCombineMode) => void;
  /** Alle Kartenfilter (Tags, Farben, Termine) zurücksetzen. */
  clearBoardFilters: () => void;
  /** Tag überall umbenennen (Karten, Filter, Erledigt-Tag). */
  renameTagGlobally: (from: string, to: string) => void;

  /** Sichtbare Kartenfelder (außer Titel) in Karten- und Detailansicht. */
  cardFieldVisibility: CardFieldVisibility;
  applyCardFieldVisibility: (next: CardFieldVisibility) => void;

  /** Wenn aus: keine Stunden-Eingabe und keine Aufwands-Anzeige (inkl. Σ). */
  effortOnTasksEnabled: boolean;
  setEffortOnTasksEnabled: (on: boolean) => void;

  /** Akzentfarbe für Notiz-Karten (Chrome). */
  noteAccentColor: NoteAccentId;
  setNoteAccentColor: (color: NoteAccentId) => void;

  /** Anzeige-Namen der Spalten (Index → Titel); leer / gleich Standard → nicht gesetzt. */
  columnTitleOverrides: Record<number, string>;
  /** Setzt die sichtbaren Spalten-Titel aus einem Dialog-Entwurf (Länge = Anzahl Spalten). */
  applyColumnTitleDraft: (draft: string[]) => void;

  /**
   * Pfad bis `nodeId` in der Outline aufklappen und Kontext auf den Parent setzen
   * (Treffer erscheint in der Kontext-Liste unter den Geschwistern — z. B. Suche).
   */
  expandToNode: (nodeId: string) => void;

  /**
   * Drill-down-Kontext der aktiven Pane (`null` = Wurzelkarten).
   * Gespiegelt aus `contextByPane[activePane]` für bestehende Call-Sites.
   */
  contextNodeId: string | null;
  /** Unabhängiger Drill-Kontext je Hälfte. */
  contextByPane: PaneContexts;
  activePane: BoardPaneId;
  setActivePane: (pane: BoardPaneId) => void;
  /** Geteilte Hauptansicht (zwei identische Panes); Standard an. */
  splitViewEnabled: boolean;
  setSplitViewEnabled: (on: boolean) => void;
  /**
   * Light-Modus: nur Baumstruktur, ohne Karten-Panes, Canvas und Seitenleisten.
   * UI-Präferenz (localStorage), nicht Teil des Board-JSON.
   */
  lightModeEnabled: boolean;
  setLightModeEnabled: (on: boolean) => void;
  setContextNodeId: (nodeId: string | null, pane?: BoardPaneId) => void;
  /** In diese Karte hinein (Kontext = nodeId). */
  drillIntoNode: (nodeId: string, pane?: BoardPaneId) => void;
  /** Eine Ebene nach oben. */
  drillUp: (pane?: BoardPaneId) => void;

  /** DnD innerhalb der Kontext-Liste (Reorder / Nest). */
  applyContextListDrag: (activeId: string, drop: ContextListDrop) => void;

  /** Karte per Shift+Pfeil in der Listen-Ansicht umsortieren / einrücken. */
  moveCardWithKeyboard: (nodeId: string, direction: CardNavDirection) => boolean;

  /** DnD in der Struktur-Leiste (gesamter Baum). */
  applyOutlineDrag: (activeId: string, drop: OutlineDrop) => void;

  /** Einheitlicher DnD-Handler für Zwischenablage und Board→Zwischenablage. */
  applyUnifiedDrag: (activeId: string, drop: UnifiedDragDrop) => void;

  /** Zwischenablage vollständig leeren. */
  clearClipboard: () => void;


  /** Farbschema (Liste, Canvas, Seitenleisten). */
  appearance: BoardAppearance;
  setAppearance: (patch: Partial<BoardAppearance>) => void;

  /** Abhängigkeits-Pfeile (Geschwister-Ebenen). */
  relations: TaskRelation[];
  /** Listen- vs. Canvas-Ansicht (gleicher Drill-Kontext). */
  boardViewMode: BoardViewMode;
  setBoardViewMode: (mode: BoardViewMode) => void;
  /** Canvas-Viewport (nicht persistiert). */
  canvasViewport: CanvasViewport;
  setCanvasViewport: (viewport: CanvasViewport) => void;
  /**
   * Sichtbare Nachfahren-Tiefen unter Fokus-Kinder (1 = nur Fokus wie bisher).
   * Nicht persistiert.
   */
  canvasDescendantLevels: number | null;
  setCanvasDescendantLevels: (levels: number | null) => void;
  /** Vorfahren-Kette beim Drill anzeigen (nicht persistiert). */
  canvasShowAncestors: boolean;
  setCanvasShowAncestors: (show: boolean) => void;
  /**
   * True während Ziehen/Resize/Rotate auf dem Canvas.
   * Nicht in der Undo-Historie; Autosave überspringt teure Persist-Keys.
   */
  canvasGeometryGesture: boolean;
  beginCanvasGeometryGesture: () => void;
  endCanvasGeometryGesture: () => void;
  /** Gruppierungs-Boxen im Canvas, pro Kontext-Ebene (key = contextNodeId ?? "__root__"). */
  canvasGroups: Record<string, CanvasGroup[]>;
  addCanvasGroup: (group: CanvasGroup) => void;
  updateCanvasGroup: (id: string, patch: Partial<Omit<CanvasGroup, "id">>) => void;
  removeCanvasGroup: (id: string) => void;
  /** Gruppe und festgehaltene Mitglieder um ein Delta verschieben (ein Undo-Schritt). */
  moveCanvasGroupBy: (id: string, dx: number, dy: number, memberIds: string[]) => void;
  /** Auswahl auf dem Canvas ausrichten / verteilen / gleiche Größe. */
  alignCanvasSelection: (mode: AlignMode, referenceId?: string) => void;
  /** Ausgewählte Canvas-Karten duplizieren (⌘D). Liefert die neuen IDs. */
  duplicateCanvasSelection: () => string[];
  /** Connect-Modus: nächster Klick wählt Quelle/Ziel. */
  relationConnectMode: boolean;
  setRelationConnectMode: (on: boolean) => void;
  relationDraftSourceId: string | null;
  setRelationDraftSourceId: (id: string | null) => void;
  selectedRelationId: string | null;
  setSelectedRelationId: (id: string | null) => void;
  /** Ausgewählte Canvas-Karte (Details-Leiste). */
  selectedCanvasNodeId: string | null;
  setSelectedCanvasNodeId: (id: string | null) => void;
  /** Multi-Select: alle ausgewählten Canvas-Karten (für gemeinsames Verschieben/Clipboard). */
  selectedCanvasNodeIds: string[];
  toggleCanvasNodeSelected: (id: string) => void;
  clearCanvasMultiSelect: () => void;
  /** Verschiebe alle multi-selected Karten um ein Delta. */
  moveCanvasNodesBy: (dx: number, dy: number) => void;
  /** Default-Typ für neue Verbindungen. */
  defaultRelationType: TaskRelationType;
  setDefaultRelationType: (type: TaskRelationType) => void;

  /** Fehlende Positionen der aktuellen Kontext-Ebene per Grid setzen. */
  ensureContextCanvasLayout: (pane?: BoardPaneId) => void;
  /** Layout für sichtbare Vorfahren/Nachfahren ohne Position (Mehrebenen-Canvas). */
  ensureCanvasVisibleLayout: (visible: readonly CanvasVisibleNode[]) => void;
  /** Karte auf dem Canvas verschieben. */
  moveCanvasNode: (nodeId: string, x: number, y: number) => void;
  /** Kartengröße ändern (E2-Style: inkl. x/y bei Ankern an gegenüberliegender Kante). */
  resizeCanvasNode: (
    nodeId: string,
    patch: { x: number; y: number; width: number; height: number },
  ) => void;
  /** Karte rotieren (Grad). */
  rotateCanvasNode: (nodeId: string, rotation: number) => void;
  /** Canvas-Stapelebene setzen bzw. relativ verschieben (Symbole/Karten). */
  setCanvasNodeZIndex: (nodeId: string, zIndex: number) => void;
  reorderCanvasNodeZIndex: (nodeId: string, action: CanvasZAction) => void;
  connectTasks: (sourceId: string, targetId: string, type?: TaskRelationType) => string | null;
  /** Pfeil-Ende umhängen: `end` ist welcher Anker (Quelle oder Ziel) neu gesetzt wird. */
  reconnectRelation: (
    relationId: string,
    end: "source" | "target",
    newNodeId: string,
  ) => boolean;
  disconnectRelation: (relationId: string) => void;
  updateRelation: (relationId: string, patch: Partial<Pick<TaskRelation, "type" | "label">>) => void;

  /** Neue Karte am Ende der Geschwisterliste unter `parentId` (`null` = Wurzel). Liefert die neue ID. */
  addCardAfter: (parentId: string | null) => string;
  /** Neue Geschwisterkarte direkt unter `afterNodeId`. */
  addCardAfterSibling: (afterNodeId: string) => string | null;
  /** Neue Notiz am Ende der Geschwisterliste unter `parentId` (`null` = Wurzel). */
  addNoteAfter: (parentId: string | null) => string;
  /** Neue Geschwisternotiz direkt unter `afterNodeId`. */
  addNoteAfterSibling: (afterNodeId: string) => string | null;
  /** Neues Canvas-Symbol am Ende der Geschwisterliste unter `parentId`. */
  addSymbolAfter: (parentId: string | null, symbolType: SymbolType) => string;
  updateCard: (
    nodeId: string,
    fields: Partial<TaskCardEditableFields & Pick<TaskNode, "entityAttributes" | "width" | "height">>,
  ) => void;
  updateNote: (nodeId: string, fields: Partial<NoteEditableFields>) => void;
  /** Karte in Markdown-Notiz umwandeln (Beschreibung → Markdown). */
  convertCardToNote: (nodeId: string) => void;
  /** Entfernt die Karte inkl. gesamtem Unterbaum. */
  removeCard: (nodeId: string) => void;
  /** Teilbaum in den Kontext-Ordner eines anderen Panels kopieren. Liefert die neue ID. */
  copyNodeToPaneContext: (nodeId: string, targetContextId: string | null) => string | null;
  /** Teilbaum in den Kontext-Ordner eines anderen Panels verschieben. */
  moveNodeToPaneContext: (nodeId: string, targetContextId: string | null) => boolean;
  /** Karte(n) in die Zwischenablage verschieben. */
  moveNodesToClipboard: (nodeIds: string[]) => void;

  /** Gesamten Board-Zustand aus Import ersetzen (Karten, Pfad, Ebenen-Namen, Einstellungen). */
  replaceBoardFromImport: (payload: BoardImportReplacePayload) => void;
  /**
   * Remote Arbeitsdatei in den laufenden Editor übernehmen:
   * Board-Inhalt ersetzen, Drill/Viewport/Auswahl soweit möglich behalten.
   */
  patchBoardFromReplication: (payload: BoardImportReplacePayload) => void;
  /**
   * Teilbaum unter `parentId` einfügen (`null` = neue Wurzel am Ende).
   * IDs im `root` werden neu vergeben, um Kollisionen zu vermeiden.
   */
  importSubtreeRoot: (parentId: string | null, root: TaskNode) => void;
  /**
   * ET2V-Kontextimport: ersetzt die direkten Kinder von `parentId` (`null` = Wurzeln),
   * übernimmt Relations zwischen diesen Geschwistern und Canvas-Gruppen für den Kontext.
   */
  importEt2vContext: (
    parentId: string | null,
    roots: TaskNode[],
    relations: TaskRelation[],
    canvasGroups: Record<string, CanvasGroup[]>,
  ) => void;
  /**
   * KI-Verfeinerung: ersetzt die gewählte Karte inkl. Teilbaum durch die importierte Wurzel.
   * Relations innerhalb des Zweigs werden ersetzt; Verweise von außen auf alte IDs entfallen.
   */
  replaceSubtreeFromAiRefinement: (
    nodeId: string,
    root: TaskNode,
    relations: TaskRelation[],
  ) => void;
  /**
   * Vorlage unter `parentId` einfügen.
   * `children`: Kinder der Vorlagen-Wurzel (oder die Wurzel selbst, wenn blatt).
   * `wrapper`: ganze Vorlagen-Wurzel als eine Unterkarte.
   * Liefert die Anzahl eingefügter Karten (Knoten gesamt).
   */
  applyTemplateUnder: (
    parentId: string,
    root: TaskNode,
    mode: "children" | "wrapper",
  ) => number;
  /** Mehrere Karten unter `parentId` einfügen (`null` = Wurzel). Liefert die neuen IDs. */
  importPastedCards: (
    parentId: string | null,
    cards: { title: string; description: string }[],
  ) => string[];
  /**
   * Mermaid-Flowchart oder -Mindmap in die aktuelle Canvas-Ebene einfügen.
   * Ein Undo-Schritt.
   */
  importCanvasMermaid: (source: string) => {
    kind: "flowchart" | "mindmap";
    nodeIds: string[];
    relationCount: number;
    groupCount: number;
  };
}

function insertNodeAtIndex(
  set: (fn: (s: TaskTreeState) => Partial<TaskTreeState>) => void,
  get: () => TaskTreeState,
  parentId: string | null,
  index: number,
  newNode: TaskNode,
): string {
  set((s) => {
    const nextRoots = refreshCalculatedEffortsInTree(
      insertUnderParent(s.roots, parentId, index, newNode),
      s.completedTag,
    );
    return { roots: nextRoots, pathIds: normalizePathIds(nextRoots, s.pathIds) };
  });
  return newNode.id;
}

function insertCardAtIndex(
  set: (fn: (s: TaskTreeState) => Partial<TaskTreeState>) => void,
  get: () => TaskTreeState,
  parentId: string | null,
  index: number,
): string {
  const id = generateUniqueTaskId(get().roots);
  const state = get();
  const cardColor = defaultColorForNewCard(state.filterColors);
  const newNode = createBlankCardNode(id, {
    tags: defaultTagsForNewCard(state.filterTags),
    ...(cardColor ? { cardColor } : {}),
  });
  return insertNodeAtIndex(set, get, parentId, index, newNode);
}

function insertNoteAtIndex(
  set: (fn: (s: TaskTreeState) => Partial<TaskTreeState>) => void,
  get: () => TaskTreeState,
  parentId: string | null,
  index: number,
): string {
  const id = generateUniqueTaskId(get().roots);
  const newNode = createBlankNoteNode(id);
  return insertNodeAtIndex(set, get, parentId, index, newNode);
}

function insertSymbolAtIndex(
  set: (fn: (s: TaskTreeState) => Partial<TaskTreeState>) => void,
  get: () => TaskTreeState,
  parentId: string | null,
  index: number,
  symbolType: SymbolType,
): string {
  const id = generateUniqueTaskId(get().roots);
  const newNode = createBlankSymbolNode(id, symbolType);
  return insertNodeAtIndex(set, get, parentId, index, newNode);
}

function syncActiveContext(
  contextByPane: PaneContexts,
  activePane: BoardPaneId,
): Pick<TaskTreeState, "contextByPane" | "contextNodeId" | "activePane"> {
  return {
    contextByPane,
    activePane,
    contextNodeId: contextByPane[activePane],
  };
}

function importedBoardContentFromPayload(payload: BoardImportReplacePayload): {
  roots: TaskNode[];
  pathIds: string[];
  collapsedIds: string[];
  cardCollapsedIds: string[];
  cardInteractionMode: CardInteractionMode;
  columnTitleOverrides: Record<number, string>;
  hideCompletedTasks?: boolean;
  completedTag?: string;
  filterTags?: string[];
  filterExcludeTags?: string[];
  filterColors?: CardColorId[];
  filterScheduleKinds?: ScheduleFilterKind[];
  filterCombineMode?: FilterCombineMode;
  cardFieldVisibility: CardFieldVisibility;
  effortOnTasksEnabled?: boolean;
  noteAccentColor?: NoteAccentId;
  clipboardRoots: TaskNode[];
  relations: TaskRelation[];
  appearance: BoardAppearance;
  canvasGroups: Record<string, CanvasGroup[]>;
} {
  const { roots } = payload;
  const pathIds = normalizePathIds(roots, payload.pathIds);
  const collapsedIds =
    payload.collapsedIds !== undefined
      ? (payload.collapsedIds ?? []).filter((x): x is string => typeof x === "string")
      : defaultBoardCollapsedIds(roots);
  const cardCollapsedIds =
    payload.cardCollapsedIds !== undefined
      ? (payload.cardCollapsedIds ?? []).filter((x): x is string => typeof x === "string")
      : defaultBoardCollapsedIds(roots);
  const cardInteractionMode: CardInteractionMode =
    payload.cardInteractionMode === "navigate" || payload.cardInteractionMode === "expand"
      ? payload.cardInteractionMode
      : "expand";
  return {
    roots,
    pathIds,
    collapsedIds,
    cardCollapsedIds,
    cardInteractionMode,
    columnTitleOverrides: payload.columnTitleOverrides,
    ...(typeof payload.hideCompletedTasks === "boolean"
      ? { hideCompletedTasks: payload.hideCompletedTasks }
      : {}),
    ...(typeof payload.completedTag === "string"
      ? { completedTag: normalizeCompletedTag(payload.completedTag) }
      : {}),
    ...(payload.filterTags !== undefined
      ? { filterTags: normalizeFilterTagList(payload.filterTags) }
      : {}),
    ...(payload.filterExcludeTags !== undefined
      ? { filterExcludeTags: normalizeFilterTagList(payload.filterExcludeTags) }
      : {}),
    ...(payload.filterColors !== undefined
      ? { filterColors: parseFilterColors(payload.filterColors) }
      : {}),
    ...(payload.filterScheduleKinds !== undefined
      ? { filterScheduleKinds: parseScheduleFilterKinds(payload.filterScheduleKinds) }
      : {}),
    ...(payload.filterCombineMode !== undefined
      ? { filterCombineMode: parseFilterCombineMode(payload.filterCombineMode) }
      : {}),
    cardFieldVisibility: mergeCardFieldVisibility(payload.cardFieldVisibility),
    ...(typeof payload.effortOnTasksEnabled === "boolean"
      ? { effortOnTasksEnabled: payload.effortOnTasksEnabled }
      : {}),
    ...(payload.noteAccentColor !== undefined
      ? { noteAccentColor: parseNoteAccent(payload.noteAccentColor) }
      : {}),
    clipboardRoots: payload.clipboardRoots ?? [],
    relations: sanitizeRelations(roots, payload.relations ?? []),
    appearance: normalizeAppearance(payload.appearance ?? DEFAULT_APPEARANCE),
    canvasGroups: parseCanvasGroupsMap(payload.canvasGroups ?? {}),
  };
}

function preserveCanvasGroupsForRoots(
  groups: Record<string, CanvasGroup[]>,
  roots: TaskNode[],
): Record<string, CanvasGroup[]> {
  const next: Record<string, CanvasGroup[]> = {};
  for (const [key, list] of Object.entries(groups)) {
    if (key === "__root__" || findNodeById(roots, key)) {
      next[key] = list;
    }
  }
  return next;
}

function cleanupAfterSubtreeRemoved(
  state: TaskTreeState,
  removedIds: Set<string>,
  nextRoots: TaskNode[],
): Partial<TaskTreeState> {
  const collapsedIds = state.collapsedIds.filter((id) => !removedIds.has(id));
  const cardCollapsedIds = state.cardCollapsedIds.filter((id) => !removedIds.has(id));
  const contextByPane = normalizePaneContexts(nextRoots, state.contextByPane, state.roots);
  return {
    roots: nextRoots,
    pathIds: normalizePathIds(nextRoots, state.pathIds),
    collapsedIds,
    cardCollapsedIds,
    relations: sanitizeRelations(nextRoots, state.relations),
    ...syncActiveContext(contextByPane, state.activePane),
  };
}

/** Nach dem ersten Geometrie-`set` in einer Geste: weitere Moves nicht einzeln aufzeichnen. */
let canvasGeometryHistoryPaused = false;

function pauseBoardHistoryAfterFirstGeometryChange(): void {
  if (canvasGeometryHistoryPaused) return;
  if (!useTaskTreeStore.getState().canvasGeometryGesture) return;
  canvasGeometryHistoryPaused = true;
  useTaskTreeStore.temporal.getState().pause();
}

function resumeBoardHistoryAfterGeometryGesture(): void {
  if (!canvasGeometryHistoryPaused) return;
  canvasGeometryHistoryPaused = false;
  useTaskTreeStore.temporal.getState().resume();
}

function moveBoardNodeToClipboard(
  state: TaskTreeState,
  nodeId: string,
  target?: ForestDropTarget,
): Partial<TaskTreeState> | null {
  const { next: boardNext, detached } = detachNodeById(state.roots, nodeId);
  if (!detached) return null;
  const removedIds = collectSubtreeNodeIds(detached);
  const nextRoots = refreshCalculatedEffortsInTree(boardNext, state.completedTag);
  const clipNext = refreshCalculatedEffortsInTree(
    insertIntoForest(state.clipboardRoots, detached, target),
    state.completedTag,
  );
  return {
    ...cleanupAfterSubtreeRemoved(state, removedIds, nextRoots),
    clipboardRoots: clipNext,
  };
}

export const useTaskTreeStore = create<TaskTreeState>()(
  temporal(
    (set, get) => ({
  roots: [],
  clipboardRoots: [],
  relations: [],
  appearance: { ...DEFAULT_APPEARANCE },
  boardViewMode: "list",
  canvasViewport: { ...DEFAULT_CANVAS_VIEWPORT },
  canvasDescendantLevels: 1,
  canvasShowAncestors: true,
  canvasGeometryGesture: false,
  canvasGroups: {} as Record<string, CanvasGroup[]>,
  relationConnectMode: false,
  relationDraftSourceId: null,
  selectedRelationId: null,
  selectedCanvasNodeId: null,
  selectedCanvasNodeIds: [] as string[],
  defaultRelationType: "untyped",
  pathIds: [],
  collapsedIds: [],
  cardCollapsedIds: [],
  cardInteractionMode: "expand",

  contextNodeId: null,
  contextByPane: { ...DEFAULT_PANE_CONTEXTS },
  activePane: "left",
  splitViewEnabled: false,
  lightModeEnabled: false,

  hideCompletedTasks: false,

  setHideCompletedTasks: (hide) => {
    set({ hideCompletedTasks: hide });
  },

  completedTag: DEFAULT_COMPLETED_TAG,

  setCompletedTag: (tag) => {
    const completedTag = normalizeCompletedTag(tag);
    set({ completedTag });
  },

  filterTags: [],
  filterExcludeTags: [],

  setFilterTags: (tags) => {
    const filterTags = normalizeFilterTagList(tags);
    set((s) => {
      const excludeKeys = new Set(filterTags.map(tagKey));
      return {
        filterTags,
        filterExcludeTags: s.filterExcludeTags.filter((t) => !excludeKeys.has(tagKey(t))),
      };
    });
  },

  addFilterTag: (tag) => {
    const label = normalizeTagLabel(tag);
    if (!label) return;
    set((s) => {
      const k = tagKey(label);
      const filterExcludeTags = s.filterExcludeTags.filter((t) => tagKey(t) !== k);
      if (s.filterTags.some((t) => tagKey(t) === k)) {
        return filterExcludeTags === s.filterExcludeTags ? {} : { filterExcludeTags };
      }
      return { filterTags: [...s.filterTags, label], filterExcludeTags };
    });
  },

  removeFilterTag: (tag) => {
    const k = tagKey(tag);
    set((s) => {
      const filterTags = s.filterTags.filter((t) => tagKey(t) !== k);
      return { filterTags };
    });
  },

  setFilterExcludeTags: (tags) => {
    const filterExcludeTags = normalizeFilterTagList(tags);
    set((s) => {
      const excludeKeys = new Set(filterExcludeTags.map(tagKey));
      return {
        filterExcludeTags,
        filterTags: s.filterTags.filter((t) => !excludeKeys.has(tagKey(t))),
      };
    });
  },

  addFilterExcludeTag: (tag) => {
    const label = normalizeTagLabel(tag);
    if (!label) return;
    set((s) => {
      const k = tagKey(label);
      const filterTags = s.filterTags.filter((t) => tagKey(t) !== k);
      if (s.filterExcludeTags.some((t) => tagKey(t) === k)) {
        return filterTags === s.filterTags ? {} : { filterTags };
      }
      return { filterExcludeTags: [...s.filterExcludeTags, label], filterTags };
    });
  },

  removeFilterExcludeTag: (tag) => {
    const k = tagKey(tag);
    set((s) => ({
      filterExcludeTags: s.filterExcludeTags.filter((t) => tagKey(t) !== k),
    }));
  },

  cycleFilterTag: (tag) => {
    const label = normalizeTagLabel(tag);
    if (!label) return;
    const k = tagKey(label);
    set((s) => {
      const included = s.filterTags.some((t) => tagKey(t) === k);
      const excluded = s.filterExcludeTags.some((t) => tagKey(t) === k);
      const withoutInclude = s.filterTags.filter((t) => tagKey(t) !== k);
      const withoutExclude = s.filterExcludeTags.filter((t) => tagKey(t) !== k);
      if (!included && !excluded) {
        return { filterTags: [...withoutInclude, label], filterExcludeTags: withoutExclude };
      }
      if (included) {
        return { filterTags: withoutInclude, filterExcludeTags: [...withoutExclude, label] };
      }
      return { filterTags: withoutInclude, filterExcludeTags: withoutExclude };
    });
  },

  filterColors: [],

  setFilterColors: (colors) => {
    set({ filterColors: parseFilterColors(colors) });
  },

  addFilterColor: (color) => {
    set((s) => {
      if (s.filterColors.includes(color)) return {};
      return { filterColors: [...s.filterColors, color] };
    });
  },

  removeFilterColor: (color) => {
    set((s) => ({
      filterColors: s.filterColors.filter((c) => c !== color),
    }));
  },

  filterScheduleKinds: [],

  setFilterScheduleKinds: (kinds) => {
    set({ filterScheduleKinds: parseScheduleFilterKinds(kinds) });
  },

  addFilterScheduleKind: (kind) => {
    set((s) => {
      if (s.filterScheduleKinds.includes(kind)) return {};
      return { filterScheduleKinds: [...s.filterScheduleKinds, kind] };
    });
  },

  removeFilterScheduleKind: (kind) => {
    set((s) => ({
      filterScheduleKinds: s.filterScheduleKinds.filter((k) => k !== kind),
    }));
  },

  filterCombineMode: "and",

  setFilterCombineMode: (mode) => {
    set({ filterCombineMode: parseFilterCombineMode(mode) });
  },

  clearBoardFilters: () => {
    set({
      filterTags: [],
      filterExcludeTags: [],
      filterColors: [],
      filterScheduleKinds: [],
    });
  },

  renameTagGlobally: (from, to) => {
    const fromKey = tagKey(from);
    const toLabel = normalizeTagLabel(to);
    if (!toLabel || fromKey === tagKey(toLabel)) return;
    set((s) => {
      const roots = refreshCalculatedEffortsInTree(
        renameTagInForest(s.roots, from, toLabel),
        s.completedTag,
      );
      const clipboardRoots = refreshCalculatedEffortsInTree(
        renameTagInForest(s.clipboardRoots, from, toLabel),
        s.completedTag,
      );
      const completedTag =
        tagKey(s.completedTag) === fromKey ? normalizeCompletedTag(toLabel) : s.completedTag;
      const filterTags = normalizeFilterTagList(
        s.filterTags.map((t) => (tagKey(t) === fromKey ? toLabel : t)),
      );
      const filterExcludeTags = normalizeFilterTagList(
        s.filterExcludeTags.map((t) => (tagKey(t) === fromKey ? toLabel : t)),
      ).filter((t) => !filterTags.some((inc) => tagKey(inc) === tagKey(t)));
      return { roots, clipboardRoots, completedTag, filterTags, filterExcludeTags };
    });
  },

  cardFieldVisibility: { ...DEFAULT_CARD_FIELD_VISIBILITY },

  applyCardFieldVisibility: (next) => {
    const cardFieldVisibility = mergeCardFieldVisibility(next);
    set({ cardFieldVisibility });
  },

  effortOnTasksEnabled: true,

  setEffortOnTasksEnabled: (on) => {
    set({ effortOnTasksEnabled: on });
  },

  noteAccentColor: DEFAULT_NOTE_ACCENT,

  setNoteAccentColor: (color) => {
    set({ noteAccentColor: parseNoteAccent(color) });
  },

  columnTitleOverrides: {},

  applyColumnTitleDraft: (draft) => {
    const columnTitleOverrides = compactColumnTitleOverrides(draft);
    set({ columnTitleOverrides });
    const co: Record<string, string> = {};
    for (const [k, v] of Object.entries(columnTitleOverrides)) {
      co[String(k)] = v;
    }
  },

  toggleNodeCollapsed: (nodeId) => {
    set((s) => {
      const has = s.collapsedIds.includes(nodeId);
      const collapsedIds = has
        ? s.collapsedIds.filter((id) => id !== nodeId)
        : [...s.collapsedIds, nodeId];
      return { collapsedIds };
    });
  },

  applyBoardDepthInView: (visibleLevels) => {
    set((s) => {
      if (s.roots.length === 0) return {};
      const collapsedIds = collapsedIdsAfterBoardDepthAction(s.collapsedIds, s.roots, visibleLevels);
      if (
        collapsedIds.length === s.collapsedIds.length &&
        collapsedIds.every((id, i) => id === s.collapsedIds[i])
      ) {
        return {};
      }
      return { collapsedIds };
    });
  },

  toggleCardCollapsed: (nodeId) => {
    set((s) => {
      const has = s.cardCollapsedIds.includes(nodeId);
      const cardCollapsedIds = has
        ? s.cardCollapsedIds.filter((id) => id !== nodeId)
        : [...s.cardCollapsedIds, nodeId];
      return { cardCollapsedIds };
    });
  },

  applyCardDepthInView: (visibleLevels) => {
    set((s) => {
      if (s.roots.length === 0) return {};
      const cardCollapsedIds = collapsedIdsAfterBoardDepthAction(
        s.cardCollapsedIds,
        s.roots,
        visibleLevels,
      );
      if (
        cardCollapsedIds.length === s.cardCollapsedIds.length &&
        cardCollapsedIds.every((id, i) => id === s.cardCollapsedIds[i])
      ) {
        return {};
      }
      return { cardCollapsedIds };
    });
  },

  setCardInteractionMode: (mode) => {
    set({ cardInteractionMode: mode });
  },

  expandToNode: (nodeId) => {
    set((s) => {
      const path = pathFromRootToNode(s.roots, nodeId);
      if (!path) return {};
      const open = new Set(path);
      const nextCollapsed = s.collapsedIds.filter((id) => !open.has(id));
      const nextCardCollapsed = s.cardCollapsedIds.filter((id) => !open.has(id));
      const collapsedUnchanged =
        nextCollapsed.length === s.collapsedIds.length &&
        nextCollapsed.every((id, i) => id === s.collapsedIds[i]);
      const cardCollapsedUnchanged =
        nextCardCollapsed.length === s.cardCollapsedIds.length &&
        nextCardCollapsed.every((id, i) => id === s.cardCollapsedIds[i]);
      const nextContext = contextIdForRevealingNode(s.roots, nodeId);
      const contextByPane = { ...s.contextByPane, [s.activePane]: nextContext };
      return {
        ...syncActiveContext(contextByPane, s.activePane),
        ...(collapsedUnchanged ? {} : { collapsedIds: nextCollapsed }),
        ...(cardCollapsedUnchanged ? {} : { cardCollapsedIds: nextCardCollapsed }),
      };
    });
  },

  setActivePane: (pane) => {
    set((s) => {
      if (s.activePane === pane) return {};
      return syncActiveContext(s.contextByPane, pane);
    });
  },

  setSplitViewEnabled: (on) => {
    set((s) => {
      if (s.splitViewEnabled === on) return {};
      if (!on) {
        return { splitViewEnabled: false, ...syncActiveContext(s.contextByPane, s.activePane) };
      }
      return { splitViewEnabled: true };
    });
  },

  setLightModeEnabled: (on) => {
    set((s) => {
      if (s.lightModeEnabled === on) return {};
      writeLightModeEnabled(on);
      return { lightModeEnabled: on };
    });
  },

  setContextNodeId: (nodeId, pane) => {
    set((s) => {
      const targetPane = pane ?? s.activePane;
      const prev = s.contextByPane[targetPane];
      const contextChanged = prev !== nodeId;
      const clearCanvasSel =
        contextChanged && targetPane === s.activePane
          ? {
              selectedCanvasNodeId: null as string | null,
              selectedCanvasNodeIds: [] as string[],
              selectedRelationId: null as string | null,
              relationDraftSourceId: null as string | null,
            }
          : {};
      if (nodeId === null) {
        const contextByPane = { ...s.contextByPane, [targetPane]: null };
        return { ...syncActiveContext(contextByPane, s.activePane), ...clearCanvasSel };
      }
      if (!findNodeById(s.roots, nodeId)) return {};
      const path = pathFromRootToNode(s.roots, nodeId);
      if (!path) return {};
      const open = new Set(path);
      const nextCollapsed = s.collapsedIds.filter((id) => !open.has(id));
      const nextCardCollapsed = s.cardCollapsedIds.filter((id) => !open.has(id));
      const collapsedUnchanged =
        nextCollapsed.length === s.collapsedIds.length &&
        nextCollapsed.every((id, i) => id === s.collapsedIds[i]);
      const cardCollapsedUnchanged =
        nextCardCollapsed.length === s.cardCollapsedIds.length &&
        nextCardCollapsed.every((id, i) => id === s.cardCollapsedIds[i]);
      const contextByPane = { ...s.contextByPane, [targetPane]: nodeId };
      return {
        ...syncActiveContext(contextByPane, s.activePane),
        ...(collapsedUnchanged ? {} : { collapsedIds: nextCollapsed }),
        ...(cardCollapsedUnchanged ? {} : { cardCollapsedIds: nextCardCollapsed }),
        ...clearCanvasSel,
      };
    });
  },

  drillIntoNode: (nodeId, pane) => {
    get().setContextNodeId(nodeId, pane);
    set({ selectedCanvasNodeId: null, selectedCanvasNodeIds: [] as string[], selectedRelationId: null, relationDraftSourceId: null });
  },

  drillUp: (pane) => {
    set((s) => {
      const targetPane = pane ?? s.activePane;
      const current = s.contextByPane[targetPane];
      if (!current) return {};
      const parent = findDirectParentId(s.roots, current);
      const next = parent === undefined ? null : parent;
      const contextByPane = { ...s.contextByPane, [targetPane]: next };
      return {
        ...syncActiveContext(contextByPane, s.activePane),
        selectedCanvasNodeId: null,
        selectedRelationId: null,
        relationDraftSourceId: null,
      };
    });
  },

  applyContextListDrag: (activeId, drop) => {
    set((s) => {
      const nextRoots = refreshCalculatedEffortsInTree(
        applyContextListDrop(s.roots, s.contextNodeId, activeId, drop),
        s.completedTag,
      );
      const nextPath = pathIdsAfterNodeMove(nextRoots, activeId, s.pathIds);
      const contextByPane = normalizePaneContexts(nextRoots, s.contextByPane, s.roots);
      return {
        roots: nextRoots,
        pathIds: nextPath,
        ...syncActiveContext(contextByPane, s.activePane),
      };
    });
  },

  moveCardWithKeyboard: (nodeId, direction) => {
    const current = get();
    const collapsedIds = collapsedIdsHidingKeyboardNest(
      current.lightModeEnabled,
      current.cardInteractionMode,
      current.collapsedIds,
      current.cardCollapsedIds,
    );
    const moved = applyKeyboardCardMove(current.roots, nodeId, direction, collapsedIds);
    if (!moved) return false;
    const nextRoots = refreshCalculatedEffortsInTree(moved.roots, current.completedTag);
    const navigateSiblingsOnly =
      !current.lightModeEnabled && current.cardInteractionMode === "navigate";
    let contextByPane = normalizePaneContexts(nextRoots, current.contextByPane, current.roots);
    const activeContext = contextByPane[current.activePane];
    if (!isCardVisibleInListContext(nextRoots, nodeId, activeContext, navigateSiblingsOnly)) {
      contextByPane = { ...contextByPane, [current.activePane]: moved.parentId };
    }
    set({
      roots: nextRoots,
      pathIds: pathIdsAfterNodeMove(nextRoots, nodeId, current.pathIds),
      relations: sanitizeRelations(nextRoots, current.relations),
      ...syncActiveContext(contextByPane, current.activePane),
    });
    return true;
  },

  applyOutlineDrag: (activeId, drop) => {
    set((s) => {
      const nextRoots = refreshCalculatedEffortsInTree(
        applyOutlineDrop(s.roots, activeId, drop),
        s.completedTag,
      );
      if (nextRoots === s.roots) return {};
      const nextPath = pathIdsAfterNodeMove(nextRoots, activeId, s.pathIds);
      const contextByPane = normalizePaneContexts(nextRoots, s.contextByPane, s.roots);
      return {
        roots: nextRoots,
        pathIds: nextPath,
        relations: sanitizeRelations(nextRoots, s.relations),
        selectedCanvasNodeId:
          drop.kind === "nest" && s.selectedCanvasNodeId === activeId
            ? null
            : s.selectedCanvasNodeId,
        selectedCanvasNodeIds: s.selectedCanvasNodeIds.filter((id) => id !== activeId),
        ...syncActiveContext(contextByPane, s.activePane),
      };
    });
  },

  applyUnifiedDrag: (activeId, drop) => {
    set((s) => {
      const location = findNodeForestLocation(s.roots, s.clipboardRoots, activeId);
      if (!location) return {};

      if (drop.type === "to-clipboard-end") {
        return moveBoardNodeToClipboard(s, activeId) ?? {};
      }

      if (drop.type === "to-clipboard") {
        return moveBoardNodeToClipboard(s, activeId, drop.target) ?? {};
      }

      if (drop.type === "within-clipboard") {
        const node = findNodeById(s.clipboardRoots, activeId);
        if (!node) return {};
        const clipNext = refreshCalculatedEffortsInTree(
          applyForestDrop(s.clipboardRoots, activeId, drop.target),
          s.completedTag,
        );
        return { clipboardRoots: clipNext };
      }

      if (drop.type === "from-clipboard-to-context") {
        const { next: clipNext, detached } = detachNodeById(s.clipboardRoots, activeId);
        if (!detached) return {};
        const boardNext = refreshCalculatedEffortsInTree(
          insertNodeIntoContextList(s.roots, s.contextNodeId, detached, drop.drop),
          s.completedTag,
        );
        if (boardNext === s.roots) return {};
        const nextPath = pathIdsAfterNodeMove(boardNext, detached.id, s.pathIds);
        const contextByPane = normalizePaneContexts(boardNext, s.contextByPane, s.roots);
        return {
          roots: boardNext,
          pathIds: nextPath,
          clipboardRoots: refreshCalculatedEffortsInTree(clipNext, s.completedTag),
          ...syncActiveContext(contextByPane, s.activePane),
        };
      }

      if (drop.type === "from-clipboard-to-outline") {
        const { next: clipNext, detached } = detachNodeById(s.clipboardRoots, activeId);
        if (!detached) return {};
        const boardNext = refreshCalculatedEffortsInTree(
          insertNodeIntoOutline(s.roots, detached, drop.drop),
          s.completedTag,
        );
        if (boardNext === s.roots) return {};
        const nextPath = pathIdsAfterNodeMove(boardNext, detached.id, s.pathIds);
        const contextByPane = normalizePaneContexts(boardNext, s.contextByPane, s.roots);
        return {
          roots: boardNext,
          pathIds: nextPath,
          clipboardRoots: refreshCalculatedEffortsInTree(clipNext, s.completedTag),
          ...syncActiveContext(contextByPane, s.activePane),
        };
      }

      if (drop.type === "from-clipboard-to-canvas") {
        const { next: clipNext, detached } = detachNodeById(s.clipboardRoots, activeId);
        if (!detached) return {};
        const parentId = s.contextNodeId;
        const insertIndex = getSiblingsList(s.roots, parentId).length;
        let boardNext = insertNodeIntoContextList(s.roots, parentId, detached, {
          kind: "gap",
          listParentId: parentId,
          insertIndex,
        });
        if (boardNext === s.roots) return {};
        boardNext = updateNodeFields(boardNext, detached.id, {
          x: snapToGrid(drop.x),
          y: snapToGrid(drop.y),
        });
        boardNext = refreshCalculatedEffortsInTree(boardNext, s.completedTag);
        const nextPath = pathIdsAfterNodeMove(boardNext, detached.id, s.pathIds);
        const contextByPane = normalizePaneContexts(boardNext, s.contextByPane, s.roots);
        return {
          roots: boardNext,
          pathIds: nextPath,
          clipboardRoots: refreshCalculatedEffortsInTree(clipNext, s.completedTag),
          selectedCanvasNodeId: detached.id,
          selectedCanvasNodeIds: [detached.id],
          ...syncActiveContext(contextByPane, s.activePane),
        };
      }

      return {};
    });
  },

  clearClipboard: () => {
    set({ clipboardRoots: [] });
  },

  setAppearance: (patch) => {
    set((s) => ({
      appearance: normalizeAppearance({ ...s.appearance, ...patch }),
    }));
  },

  setBoardViewMode: (mode) => {
    set({ boardViewMode: mode });
  },

  setCanvasViewport: (viewport) => {
    set({ canvasViewport: viewport });
  },

  setCanvasDescendantLevels: (levels) => {
    if (levels === null) {
      set({ canvasDescendantLevels: null });
      return;
    }
    set({ canvasDescendantLevels: Math.max(1, Math.floor(levels)) });
  },

  setCanvasShowAncestors: (show) => {
    set({ canvasShowAncestors: show });
  },

  beginCanvasGeometryGesture: () => {
    if (get().canvasGeometryGesture) return;
    set({ canvasGeometryGesture: true });
  },

  endCanvasGeometryGesture: () => {
    resumeBoardHistoryAfterGeometryGesture();
    if (!get().canvasGeometryGesture) return;
    set({ canvasGeometryGesture: false });
  },

  addCanvasGroup: (group) => {
    const key = get().contextNodeId ?? "__root__";
    const prev = get().canvasGroups;
    const list = prev[key] ?? [];
    const color = parseGroupColor(group.color) ?? defaultGroupColor(list.length);
    set({ canvasGroups: { ...prev, [key]: [...list, { ...group, color }] } });
  },

  updateCanvasGroup: (id, patch) => {
    const key = get().contextNodeId ?? "__root__";
    const prev = get().canvasGroups;
    const list = prev[key] ?? [];
    const nextPatch = { ...patch };
    if ("color" in nextPatch) {
      const parsed = parseGroupColor(nextPatch.color);
      if (parsed) nextPatch.color = parsed;
      else delete nextPatch.color;
    }
    set({ canvasGroups: { ...prev, [key]: list.map((g) => (g.id === id ? { ...g, ...nextPatch } : g)) } });
    pauseBoardHistoryAfterFirstGeometryChange();
  },

  removeCanvasGroup: (id) => {
    const key = get().contextNodeId ?? "__root__";
    const prev = get().canvasGroups;
    const list = prev[key] ?? [];
    set({ canvasGroups: { ...prev, [key]: list.filter((g) => g.id !== id) } });
  },

  moveCanvasGroupBy: (id, dx, dy, memberIds) => {
    if (dx === 0 && dy === 0) return;
    const s = get();
    const key = s.contextNodeId ?? "__root__";
    const prev = s.canvasGroups;
    const list = prev[key] ?? [];
    if (!list.some((g) => g.id === id)) return;
    const nextGroups = {
      ...prev,
      [key]: list.map((g) => (g.id === id ? { ...g, x: g.x + dx, y: g.y + dy } : g)),
    };
    const nextRoots =
      memberIds.length === 0 ? s.roots : translateNodesBy(s.roots, new Set(memberIds), dx, dy);
    set({
      canvasGroups: nextGroups,
      ...(nextRoots !== s.roots ? { roots: nextRoots } : {}),
    });
    pauseBoardHistoryAfterFirstGeometryChange();
  },

  alignCanvasSelection: (mode, referenceId) => {
    set((s) => {
      const ids =
        s.selectedCanvasNodeIds.length > 0
          ? s.selectedCanvasNodeIds
          : s.selectedCanvasNodeId
            ? [s.selectedCanvasNodeId]
            : [];
      if (ids.length < 2) return {};
      const idSet = new Set(ids);
      const siblings = contextChildren(s.roots, s.contextNodeId, { includeSymbols: true });
      const selected = siblings.filter((n) => idSet.has(n.id));
      const patches = computeAlignPatches(selected, mode, referenceId ?? s.selectedCanvasNodeId ?? undefined);
      if (patches.length === 0) return {};
      return { roots: applyGeometryPatches(s.roots, patches) };
    });
  },

  duplicateCanvasSelection: () => {
    const s = get();
    const ids =
      s.selectedCanvasNodeIds.length > 0
        ? s.selectedCanvasNodeIds
        : s.selectedCanvasNodeId
          ? [s.selectedCanvasNodeId]
          : [];
    const result = duplicateCanvasNodes(s.roots, s.relations ?? [], ids, {
      clipboardRoots: s.clipboardRoots,
    });
    if (!result) return [];
    const nextRoots = refreshCalculatedEffortsInTree(result.roots, s.completedTag);
    set({
      roots: nextRoots,
      pathIds: normalizePathIds(nextRoots, s.pathIds),
      relations: sanitizeRelations(nextRoots, result.relations),
      selectedCanvasNodeIds: result.newIds,
      selectedCanvasNodeId: result.newIds.length === 1 ? result.newIds[0]! : result.newIds[result.newIds.length - 1]!,
      selectedRelationId: null,
    });
    return result.newIds;
  },

  setRelationConnectMode: (on) => {
    set({
      relationConnectMode: on,
      ...(on ? {} : { relationDraftSourceId: null }),
    });
  },

  setRelationDraftSourceId: (id) => {
    set({ relationDraftSourceId: id });
  },

  setSelectedRelationId: (id) => {
    set({
      selectedRelationId: id,
      ...(id ? { selectedCanvasNodeId: null } : {}),
    });
  },

  setSelectedCanvasNodeId: (id) => {
    set({
      selectedCanvasNodeId: id,
      selectedCanvasNodeIds: [] as string[],
      ...(id ? { selectedRelationId: null } : {}),
    });
  },

  toggleCanvasNodeSelected: (id) => {
    const prev = get().selectedCanvasNodeIds;
    const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
    set({ selectedCanvasNodeIds: next, selectedCanvasNodeId: next.length === 1 ? next[0]! : null });
  },

  clearCanvasMultiSelect: () => {
    set({ selectedCanvasNodeIds: [] });
  },

  moveCanvasNodesBy: (dx, dy) => {
    if (dx === 0 && dy === 0) return;
    const { roots, selectedCanvasNodeIds } = get();
    if (selectedCanvasNodeIds.length === 0) return;
    const nextRoots = translateNodesBy(roots, new Set(selectedCanvasNodeIds), dx, dy);
    if (nextRoots === roots) return;
    set({ roots: nextRoots });
    pauseBoardHistoryAfterFirstGeometryChange();
  },

  setDefaultRelationType: (type) => {
    set({ defaultRelationType: type });
  },

  ensureContextCanvasLayout: (pane) => {
    set((s) => {
      const paneId = pane ?? s.activePane;
      const contextId = s.contextByPane[paneId];
      const children = contextChildren(s.roots, contextId);
      const laidOut = ensureCanvasLayout(children);
      if (laidOut === children) return {};
      const nextRoots = replaceSiblingsInForest(s.roots, contextId, laidOut);
      return {
        roots: nextRoots,
        pathIds: normalizePathIds(nextRoots, s.pathIds),
      };
    });
  },

  ensureCanvasVisibleLayout: (visible) => {
    set((s) => {
      const nextRoots = layoutVisibleCanvasNodes(s.roots, visible);
      if (nextRoots === s.roots) return {};
      return {
        roots: nextRoots,
        pathIds: normalizePathIds(nextRoots, s.pathIds),
      };
    });
  },

  moveCanvasNode: (nodeId, x, y) => {
    const nx = snapToGrid(x);
    const ny = snapToGrid(y);
    const node = findNodeById(get().roots, nodeId);
    if (!node || (node.x === nx && node.y === ny)) return;
    const nextRoots = updateNodeFields(get().roots, nodeId, { x: nx, y: ny });
    if (nextRoots === get().roots) return;
    set({ roots: nextRoots });
    pauseBoardHistoryAfterFirstGeometryChange();
  },

  resizeCanvasNode: (nodeId, patch) => {
    const node = findNodeById(get().roots, nodeId);
    if (!node) return;
    const minW = node.kind === "symbol" ? 40 : 100;
    const minH = node.kind === "symbol" ? 40 : 60;
    const x = Math.round(patch.x);
    const y = Math.round(patch.y);
    const width = Math.max(minW, Math.round(patch.width));
    const height = Math.max(minH, Math.round(patch.height));
    if (node.x === x && node.y === y && node.width === width && node.height === height) return;
    const nextRoots = updateNodeFields(get().roots, nodeId, { x, y, width, height });
    if (nextRoots === get().roots) return;
    set({ roots: nextRoots });
    pauseBoardHistoryAfterFirstGeometryChange();
  },

  rotateCanvasNode: (nodeId, rotation) => {
    const nextRotation = Math.round(rotation * 10) / 10;
    const node = findNodeById(get().roots, nodeId);
    if (!node || node.rotation === nextRotation) return;
    const nextRoots = updateNodeFields(get().roots, nodeId, { rotation: nextRotation });
    if (nextRoots === get().roots) return;
    set({ roots: nextRoots });
    pauseBoardHistoryAfterFirstGeometryChange();
  },

  setCanvasNodeZIndex: (nodeId, zIndex) => {
    set((s) => {
      const nextRoots = updateNodeFields(s.roots, nodeId, {
        zIndex: Math.round(zIndex),
      });
      return { roots: nextRoots, pathIds: normalizePathIds(nextRoots, s.pathIds) };
    });
  },

  reorderCanvasNodeZIndex: (nodeId, action) => {
    set((s) => {
      const parentId = findDirectParentId(s.roots, nodeId);
      if (parentId === undefined) return {};
      const siblings = getSiblingsList(s.roots, parentId);
      const patches = computeCanvasZIndexPatches(siblings, nodeId, action);
      if (patches.length === 0) return {};
      let nextRoots = s.roots;
      for (const patch of patches) {
        nextRoots = updateNodeFields(nextRoots, patch.id, { zIndex: patch.zIndex });
      }
      return { roots: nextRoots, pathIds: normalizePathIds(nextRoots, s.pathIds) };
    });
  },

  connectTasks: (sourceId, targetId, type) => {
    const state = get();
    if (!canConnectSiblings(state.roots, sourceId, targetId)) return null;
    const relType = type ?? state.defaultRelationType;
    if ((state.relations ?? []).some((r) => r.sourceId === sourceId && r.targetId === targetId)) {
      return null;
    }
    const existing = state.relations ?? [];
    const id = createRelationId(existing);
    const relation: TaskRelation = {
      id,
      sourceId,
      targetId,
      type: relType,
    };
    set({
      relations: sanitizeRelations(state.roots, [...existing, relation]),
      relationDraftSourceId: null,
      relationConnectMode: false,
      selectedRelationId: id,
      selectedCanvasNodeId: null,
      selectedCanvasNodeIds: [] as string[],
    });
    return id;
  },

  disconnectRelation: (relationId) => {
    set((s) => ({
      relations: (s.relations ?? []).filter((r) => r.id !== relationId),
      selectedRelationId: s.selectedRelationId === relationId ? null : s.selectedRelationId,
    }));
  },

  reconnectRelation: (relationId, end, newNodeId) => {
    const state = get();
    const rel = (state.relations ?? []).find((r) => r.id === relationId);
    if (!rel) return false;
    const nextSourceId = end === "source" ? newNodeId : rel.sourceId;
    const nextTargetId = end === "target" ? newNodeId : rel.targetId;
    if (nextSourceId === rel.sourceId && nextTargetId === rel.targetId) return true;
    if (!canConnectSiblings(state.roots, nextSourceId, nextTargetId)) return false;
    if (
      (state.relations ?? []).some(
        (r) =>
          r.id !== relationId &&
          r.sourceId === nextSourceId &&
          r.targetId === nextTargetId,
      )
    ) {
      return false;
    }
    set({
      relations: sanitizeRelations(
        state.roots,
        (state.relations ?? []).map((r) =>
          r.id === relationId
            ? { ...r, sourceId: nextSourceId, targetId: nextTargetId }
            : r,
        ),
      ),
      selectedRelationId: relationId,
    });
    return true;
  },

  updateRelation: (relationId, patch) => {
    set((s) => ({
      relations: (s.relations ?? []).map((r) =>
        r.id === relationId
          ? {
              ...r,
              ...(patch.type ? { type: patch.type } : {}),
              ...(patch.label !== undefined
                ? { label: patch.label.trim() || undefined }
                : {}),
            }
          : r,
      ),
    }));
  },

  addCardAfter: (parentId) => {
    const index = getSiblingsList(get().roots, parentId).length;
    return insertCardAtIndex(set, get, parentId, index);
  },

  addCardAfterSibling: (afterNodeId) => {
    const roots = get().roots;
    const parentId = findDirectParentId(roots, afterNodeId);
    if (parentId === undefined) return null;
    const sibs = getSiblingsList(roots, parentId);
    const idx = sibs.findIndex((n) => n.id === afterNodeId);
    const index = idx >= 0 ? idx + 1 : sibs.length;
    return insertCardAtIndex(set, get, parentId, index);
  },

  addNoteAfter: (parentId) => {
    const index = getSiblingsList(get().roots, parentId).length;
    return insertNoteAtIndex(set, get, parentId, index);
  },

  addNoteAfterSibling: (afterNodeId) => {
    const roots = get().roots;
    const parentId = findDirectParentId(roots, afterNodeId);
    if (parentId === undefined) return null;
    const sibs = getSiblingsList(roots, parentId);
    const idx = sibs.findIndex((n) => n.id === afterNodeId);
    const index = idx >= 0 ? idx + 1 : sibs.length;
    return insertNoteAtIndex(set, get, parentId, index);
  },

  addSymbolAfter: (parentId, symbolType) => {
    const index = getSiblingsList(get().roots, parentId).length;
    return insertSymbolAtIndex(set, get, parentId, index, symbolType);
  },

  updateCard: (nodeId, fields) => {
    set((s) => {
      const nextRoots = refreshCalculatedEffortsInTree(
        updateNodeFields(s.roots, nodeId, fields),
        s.completedTag,
      );
      return { roots: nextRoots, pathIds: normalizePathIds(nextRoots, s.pathIds) };
    });
  },

  updateNote: (nodeId, fields) => {
    set((s) => {
      const nextRoots = updateNodeFields(s.roots, nodeId, fields);
      return {
        roots: nextRoots,
        pathIds: normalizePathIds(nextRoots, s.pathIds),
      };
    });
  },

  convertCardToNote: (nodeId) => {
    set((s) => {
      const node = findNodeById(s.roots, nodeId);
      if (!node || node.kind === "note" || node.kind === "symbol") return {};
      const nextRoots = convertCardToNoteInForest(s.roots, nodeId);
      if (nextRoots === s.roots) return {};
      return {
        roots: nextRoots,
        pathIds: normalizePathIds(nextRoots, s.pathIds),
      };
    });
  },

  removeCard: (nodeId) => {
    set((s) => {
      const { next, detached } = detachNodeById(s.roots, nodeId);
      if (!detached) return {};
      const removedIds = collectSubtreeNodeIds(detached);
      const nextRoots = refreshCalculatedEffortsInTree(next, s.completedTag);
      const collapsedIds = s.collapsedIds.filter((id) => !removedIds.has(id));
      const cardCollapsedIds = s.cardCollapsedIds.filter((id) => !removedIds.has(id));
      const contextByPane = normalizePaneContexts(nextRoots, s.contextByPane, s.roots);
      return {
        roots: nextRoots,
        pathIds: normalizePathIds(nextRoots, s.pathIds),
        collapsedIds,
        cardCollapsedIds,
        relations: sanitizeRelations(nextRoots, s.relations),
        selectedRelationId: s.relations.some(
          (r) =>
            r.id === s.selectedRelationId &&
            (removedIds.has(r.sourceId) || removedIds.has(r.targetId)),
        )
          ? null
          : s.selectedRelationId,
        selectedCanvasNodeId: removedIds.has(s.selectedCanvasNodeId ?? "")
          ? null
          : s.selectedCanvasNodeId,
        ...syncActiveContext(contextByPane, s.activePane),
      };
    });
  },

  copyNodeToPaneContext: (nodeId, targetContextId) => {
    let newId: string | null = null;
    set((s) => {
      const result = copyNodeToContext(
        s.roots,
        s.relations,
        nodeId,
        targetContextId,
        s.clipboardRoots,
      );
      if (!result) return {};
      newId = result.newId;
      const nextRoots = refreshCalculatedEffortsInTree(result.roots, s.completedTag);
      return {
        roots: nextRoots,
        pathIds: normalizePathIds(nextRoots, s.pathIds),
        relations: sanitizeRelations(nextRoots, result.relations),
      };
    });
    return newId;
  },

  moveNodeToPaneContext: (nodeId, targetContextId) => {
    let moved = false;
    set((s) => {
      const result = moveNodeToContext(s.roots, nodeId, targetContextId);
      if (!result) return {};
      moved = true;
      const nextRoots = refreshCalculatedEffortsInTree(result.roots, s.completedTag);
      const contextByPane = normalizePaneContexts(nextRoots, s.contextByPane, s.roots);
      return {
        roots: nextRoots,
        pathIds: pathIdsAfterNodeMove(nextRoots, nodeId, s.pathIds),
        relations: sanitizeRelations(nextRoots, s.relations),
        ...syncActiveContext(contextByPane, s.activePane),
      };
    });
    return moved;
  },

  moveNodesToClipboard: (nodeIds) => {
    set((s) => {
      let state: Partial<TaskTreeState> & { roots: TaskNode[]; clipboardRoots: TaskNode[] } = {
        roots: s.roots,
        clipboardRoots: s.clipboardRoots,
      };
      for (const nodeId of nodeIds) {
        const result = moveBoardNodeToClipboard({ ...s, ...state } as TaskTreeState, nodeId);
        if (result) {
          state = { ...state, ...result } as typeof state;
        }
      }
      if (state.roots === s.roots) return {};
      return {
        ...state,
        selectedCanvasNodeId: null,
        selectedCanvasNodeIds: [],
      };
    });
  },

  replaceBoardFromImport: (payload) => {
    const content = importedBoardContentFromPayload(payload);
    set({
      ...content,
      ...syncActiveContext({ ...DEFAULT_PANE_CONTEXTS }, "left"),
      selectedRelationId: null,
      selectedCanvasNodeId: null,
      selectedCanvasNodeIds: [] as string[],
      relationDraftSourceId: null,
    });
  },

  patchBoardFromReplication: (payload) => {
    set((s) => {
      const content = importedBoardContentFromPayload(payload);
      const { roots, relations } = content;
      const currentPath = normalizePathIds(roots, s.pathIds);
      const pathIds =
        s.pathIds.length === 0 ? currentPath : currentPath.length > 0 ? currentPath : content.pathIds;
      const contextByPane = normalizePaneContexts(roots, s.contextByPane, s.roots);
      const liveIds = collectAllNodeIds(roots);
      const selectedCanvasNodeIds = s.selectedCanvasNodeIds.filter((id) => liveIds.has(id));
      const selectedCanvasNodeId =
        s.selectedCanvasNodeId && liveIds.has(s.selectedCanvasNodeId)
          ? s.selectedCanvasNodeId
          : (selectedCanvasNodeIds[0] ?? null);
      const selectedRelationId =
        s.selectedRelationId && relations.some((r) => r.id === s.selectedRelationId)
          ? s.selectedRelationId
          : null;
      const relationDraftSourceId =
        s.relationDraftSourceId && liveIds.has(s.relationDraftSourceId)
          ? s.relationDraftSourceId
          : null;
      return {
        ...content,
        pathIds,
        ...syncActiveContext(contextByPane, s.activePane),
        canvasGroups:
          payload.canvasGroups !== undefined
            ? preserveCanvasGroupsForRoots(content.canvasGroups, roots)
            : preserveCanvasGroupsForRoots(s.canvasGroups, roots),
        selectedRelationId,
        selectedCanvasNodeId,
        selectedCanvasNodeIds,
        relationDraftSourceId,
      };
    });
  },

  importSubtreeRoot: (parentId, root) => {
    set((s) => {
      const takenNow = collectAllNodeIds([...s.roots, ...s.clipboardRoots]);
      const fresh = remapTaskNodeIds(root, takenNow);
      if (parentId !== null && !findNodeById(s.roots, parentId)) return {};
      if (parentId === null) {
        const nextRoots = [...s.roots, fresh];
        return { roots: nextRoots, pathIds: normalizePathIds(nextRoots, s.pathIds) };
      }
      const sibs = getSiblingsList(s.roots, parentId);
      const nextRoots = refreshCalculatedEffortsInTree(
        insertUnderParent(s.roots, parentId, sibs.length, fresh),
        s.completedTag,
      );
      return { roots: nextRoots, pathIds: normalizePathIds(nextRoots, s.pathIds) };
    });
  },

  replaceSubtreeFromAiRefinement: (nodeId, root, relations) => {
    set((s) => {
      const existing = findNodeById(s.roots, nodeId);
      if (!existing) return {};
      const oldIds = collectSubtreeNodeIds(existing);
      const takenNow = collectAllNodeIds([...s.roots, ...s.clipboardRoots]);
      const { roots: freshForest, idMap } = remapTaskNodeForestWithIdMap([root], takenNow);
      const fresh = freshForest[0];
      if (!fresh) return {};
      const nextRoots = refreshCalculatedEffortsInTree(
        replaceNodeById(s.roots, nodeId, fresh),
        s.completedTag,
      );
      const keptRels = s.relations.filter(
        (r) => !oldIds.has(r.sourceId) && !oldIds.has(r.targetId),
      );
      const mergedRels = [...keptRels];
      for (const r of relations) {
        mergedRels.push({
          ...r,
          id: createRelationId(mergedRels),
          sourceId: idMap.get(r.sourceId) ?? r.sourceId,
          targetId: idMap.get(r.targetId) ?? r.targetId,
        });
      }
      return {
        roots: nextRoots,
        relations: sanitizeRelations(nextRoots, mergedRels),
        pathIds: normalizePathIds(nextRoots, s.pathIds),
      };
    });
  },

  importEt2vContext: (parentId, roots, relations, canvasGroups) => {
    set((s) => {
      if (parentId !== null && !findNodeById(s.roots, parentId)) return {};
      const takenNow = collectAllNodeIds([...s.roots, ...s.clipboardRoots]);
      const { roots: fresh, idMap } = remapTaskNodeForestWithIdMap(roots, takenNow);
      const oldChildren =
        parentId === null
          ? s.roots
          : (findNodeById(s.roots, parentId)?.children ?? []);
      const oldIds = new Set(oldChildren.map((c) => c.id));
      const nextRoots = refreshCalculatedEffortsInTree(
        replaceChildrenUnderParent(s.roots, parentId, fresh),
        s.completedTag,
      );
      const keptRels = s.relations.filter(
        (r) => !(oldIds.has(r.sourceId) && oldIds.has(r.targetId)),
      );
      const mergedRels = [...keptRels];
      for (const r of relations) {
        mergedRels.push({
          ...r,
          id: createRelationId(mergedRels),
          sourceId: idMap.get(r.sourceId) ?? r.sourceId,
          targetId: idMap.get(r.targetId) ?? r.targetId,
        });
      }
      const nextRelations = sanitizeRelations(nextRoots, mergedRels);
      const ctxKey = parentId ?? "__root__";
      const nextCanvasGroups = { ...s.canvasGroups };
      const imported = canvasGroups[ctxKey] ?? canvasGroups.__root__ ?? [];
      if (imported.length) {
        nextCanvasGroups[ctxKey] = imported;
      }
      return {
        roots: nextRoots,
        relations: nextRelations,
        canvasGroups: nextCanvasGroups,
        pathIds: normalizePathIds(nextRoots, s.pathIds),
      };
    });
  },

  applyTemplateUnder: (parentId, root, mode) => {
    let insertedCount = 0;
    set((s) => {
      if (!findNodeById(s.roots, parentId)) return {};
      const taken = collectAllNodeIds([...s.roots, ...s.clipboardRoots]);
      const toInsert: TaskNode[] =
        mode === "wrapper"
          ? [root]
          : root.children.length > 0
            ? [...root.children]
            : [root];
      const fresh = remapTaskNodeForest(toInsert, taken);
      insertedCount = fresh.reduce((n, node) => n + collectSubtreeNodeIds(node).size, 0);
      let nextRoots = s.roots;
      let startIndex = getSiblingsList(nextRoots, parentId).length;
      for (const node of fresh) {
        nextRoots = insertUnderParent(nextRoots, parentId, startIndex, node);
        startIndex += 1;
      }
      nextRoots = refreshCalculatedEffortsInTree(nextRoots, s.completedTag);
      return { roots: nextRoots, pathIds: normalizePathIds(nextRoots, s.pathIds) };
    });
    return insertedCount;
  },

  importPastedCards: (parentId, cards) => {
    if (cards.length === 0) return [];
    const createdIds: string[] = [];
    set((s) => {
      if (parentId !== null && !findNodeById(s.roots, parentId)) return {};
      let nextRoots = s.roots;
      const taken = collectAllNodeIds(nextRoots);
      const startIndex = getSiblingsList(nextRoots, parentId).length;
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i]!;
        const id = generateUniqueTaskIdFromTaken(taken);
        taken.add(id);
        createdIds.push(id);
        const cardColor = defaultColorForNewCard(s.filterColors);
        const newNode: TaskNode = {
          id,
          title: card.title,
          link: "",
          command: "",
          description: card.description,
          tags: defaultTagsForNewCard(s.filterTags),
          dueDate: null,
          reminderDate: null,
          effort: 0,
          effortUnit: "hours",
          effortSource: "manual",
          ...(cardColor ? { cardColor } : {}),
          children: [],
        };
        nextRoots = insertUnderParent(nextRoots, parentId, startIndex + i, newNode);
      }
      const refreshed = refreshCalculatedEffortsInTree(nextRoots, s.completedTag);
      return { roots: refreshed, pathIds: normalizePathIds(refreshed, s.pathIds) };
    });
    return createdIds;
  },

  importCanvasMermaid: (source) => {
    let parsed = parseMermaidToCanvas(source);
    const state = get();
    const parentId = state.contextNodeId;
    const siblings = contextChildren(state.roots, parentId, { includeSymbols: true });
    const placed = siblings.filter(nodeHasCanvasPosition);
    if (placed.length > 0) {
      let maxRight = 0;
      for (const n of placed) {
        const r = taskCardRect(n);
        maxRight = Math.max(maxRight, r.x + r.w);
      }
      const minX = Math.min(...parsed.nodes.map((n) => n.x ?? 80), 80);
      parsed = offsetMermaidImport(parsed, maxRight + 80 - minX, 0);
    }
    const taken = collectAllNodeIds([...state.roots, ...state.clipboardRoots]);
    parsed = remapMermaidImport(parsed, taken);
    const nodeIds = parsed.nodes.map((n) => n.id);
    set((s) => {
      let nextRoots = s.roots;
      let index = getSiblingsList(nextRoots, parentId).length;
      for (const node of parsed.nodes) {
        nextRoots = insertUnderParent(nextRoots, parentId, index, node);
        index += 1;
      }
      let relations = s.relations ?? [];
      for (const r of parsed.relations) {
        if (!canConnectSiblings(nextRoots, r.sourceId, r.targetId)) continue;
        if (relations.some((x) => x.sourceId === r.sourceId && x.targetId === r.targetId)) continue;
        relations = [
          ...relations,
          {
            id: createRelationId(relations),
            sourceId: r.sourceId,
            targetId: r.targetId,
            type: r.type,
            ...(r.label ? { label: r.label } : {}),
          },
        ];
      }
      const key = parentId ?? "__root__";
      const prevGroups = s.canvasGroups;
      const list = [...(prevGroups[key] ?? [])];
      for (const g of parsed.groups) {
        list.push({
          id: `grp-${Date.now().toString(36)}-${list.length.toString(36)}`,
          label: g.label,
          x: g.x,
          y: g.y,
          width: g.width,
          height: g.height,
          color: defaultGroupColor(list.length),
        });
      }
      return {
        roots: refreshCalculatedEffortsInTree(nextRoots, s.completedTag),
        pathIds: normalizePathIds(nextRoots, s.pathIds),
        relations: sanitizeRelations(nextRoots, relations),
        canvasGroups: { ...prevGroups, [key]: list },
        selectedCanvasNodeIds: nodeIds,
        selectedCanvasNodeId: nodeIds.length === 1 ? nodeIds[0]! : null,
        selectedRelationId: null,
      };
    });
    return {
      kind: parsed.kind,
      nodeIds,
      relationCount: parsed.relations.length,
      groupCount: parsed.groups.length,
    };
  },
    }),
    {
      limit: 80,
      partialize: partializeBoardHistory,
      equality: boardHistoryEqual,
    },
  ),
);

/** Historie leeren (nach Datei laden / Board-Import). */
export function clearBoardHistory(): void {
  resumeBoardHistoryAfterGeometryGesture();
  useTaskTreeStore.temporal.getState().clear();
}

/** Aktion ohne Historie-Eintrag ausführen und Stack danach leeren. */
export function runWithoutBoardHistory(fn: () => void): void {
  const temporalStore = useTaskTreeStore.temporal.getState();
  temporalStore.pause();
  canvasGeometryHistoryPaused = false;
  try {
    fn();
  } finally {
    temporalStore.clear();
    temporalStore.resume();
  }
}

export function undoBoard(): void {
  useTaskTreeStore.temporal.getState().undo();
}

export function redoBoard(): void {
  useTaskTreeStore.temporal.getState().redo();
}

export function getNodeOrNull(roots: TaskNode[], id: string): TaskNode | null {
  return findNodeById(roots, id);
}
