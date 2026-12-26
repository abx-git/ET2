"use client";

import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalJustifyCenter,
  AlignHorizontalSpaceBetween,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceBetween,
  CircleHelp,
  ClipboardCopy,
  Copy,
  Download,
  FileCode2,
  FileText,
  FileType2,
  Image,
  Printer,
  Loader2,
  Maximize2,
  RotateCcw,
  Shapes,
  Spline,
  SquareDashed,
  StretchHorizontal,
  StretchVertical,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";

import {
  ALIGN_MODE_LABELS,
  ALIGN_MODES_THREE,
  ALIGN_MODES_TWO,
  type AlignMode,
} from "@/lib/element-align";
import {
  getSymbolTypeDefinition,
  listSymbolTypesByGroup,
  SYMBOL_GROUP_LABELS,
  SYMBOL_GROUPS,
  type SymbolType,
} from "@/lib/diagram-symbol";
import { DepthLevelsControl } from "@/components/depth-levels-control";
import {
  TASK_RELATION_TYPE_LABELS,
  TASK_RELATION_TYPES,
  type TaskRelationType,
} from "@/types/task-relation";

type ToolbarMenuId = "export" | "align" | "symbols";

export interface CanvasToolbarProps {
  relationConnectMode: boolean;
  onToggleConnect: () => void;
  defaultRelationType: TaskRelationType;
  onDefaultRelationTypeChange: (type: TaskRelationType) => void;
  onFitAll: () => void;
  onResetView: () => void;
  onExportPrompt: () => void | Promise<void>;
  onExportPdf: () => void;
  onExportPrint: () => void;
  onExportPng: () => void;
  onExportSvg: () => void;
  onCopyDrawio: () => void;
  onExportMermaid: () => void;
  onImportMermaid: () => void;
  onExportEt2v: () => void;
  onImportEt2v: () => void;
  pdfExporting: boolean;
  imageExporting: "png" | "svg" | null;
  drawioCopied: boolean;
  selectedCount: number;
  canDuplicate: boolean;
  onAlign: (mode: AlignMode) => void;
  onDuplicate: () => void;
  onAddGroup: () => void;
  placingSymbolType: SymbolType | null;
  symbolPaletteOpen: boolean;
  onSymbolPaletteOpenChange: (open: boolean) => void;
  onPickSymbol: (type: SymbolType) => void;
  onCancelPlacing: () => void;
  onOpenHelp: () => void;
  canvasMaxDepth?: number;
  canvasDescendantLevels?: number | null;
  onApplyCanvasDepth?: (level: number) => void;
  onExpandCanvasDepth?: () => void;
  canvasShowAncestors?: boolean;
  onToggleCanvasAncestors?: () => void;
  contextDrilled?: boolean;
}

const iconClass = "h-3.5 w-3.5 shrink-0";

const btnClass = "et2-canvas-btn";

const menuItemClass = "et2-canvas-menu-item";

const ALIGN_ICONS: Record<AlignMode, typeof AlignStartHorizontal> = {
  left: AlignStartVertical,
  centerX: AlignCenterVertical,
  right: AlignEndVertical,
  top: AlignStartHorizontal,
  centerY: AlignCenterHorizontal,
  bottom: AlignEndHorizontal,
  distributeX: AlignHorizontalSpaceBetween,
  distributeY: AlignVerticalSpaceBetween,
  sameWidth: StretchHorizontal,
  sameHeight: StretchVertical,
};

function ToolbarDivider() {
  return <span className="mx-0.5 hidden h-4 w-px bg-[var(--border)] sm:block" aria-hidden />;
}

function ToolbarMenu({
  id,
  open,
  align = "left",
  widthClass = "w-56",
  children,
}: {
  id: string;
  open: boolean;
  align?: "left" | "right";
  widthClass?: string;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      id={id}
      role="menu"
      className={[
        "et2-canvas-menu origin-top",
        widthClass,
        align === "right" ? "right-0" : "left-0",
      ].join(" ")}
    >
      {children}
    </div>
  );
}

export function CanvasToolbar({
  relationConnectMode,
  onToggleConnect,
  defaultRelationType,
  onDefaultRelationTypeChange,
  onFitAll,
  onResetView,
  onExportPrompt,
  onExportPdf,
  onExportPrint,
  onExportPng,
  onExportSvg,
  onCopyDrawio,
  onExportMermaid,
  onImportMermaid,
  onExportEt2v,
  onImportEt2v,
  pdfExporting,
  imageExporting,
  drawioCopied,
  selectedCount,
  canDuplicate,
  onAlign,
  onDuplicate,
  onAddGroup,
  placingSymbolType,
  symbolPaletteOpen,
  onSymbolPaletteOpenChange,
  onPickSymbol,
  onCancelPlacing,
  onOpenHelp,
  canvasMaxDepth = 1,
  canvasDescendantLevels = 1,
  onApplyCanvasDepth,
  onExpandCanvasDepth,
  canvasShowAncestors = true,
  onToggleCanvasAncestors,
  contextDrilled = false,
}: CanvasToolbarProps) {
  const [menu, setMenu] = useState<Exclude<ToolbarMenuId, "symbols"> | null>(null);
  const [promptCopied, setPromptCopied] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const exportMenuId = useId();
  const alignMenuId = useId();
  const symbolsMenuId = useId();
  const exportBusy = pdfExporting || imageExporting !== null;
  const openMenu: ToolbarMenuId | null = symbolPaletteOpen ? "symbols" : menu;

  const closeMenus = useCallback(() => {
    setMenu(null);
    onSymbolPaletteOpenChange(false);
  }, [onSymbolPaletteOpenChange]);

  const toggleMenu = (id: ToolbarMenuId) => {
    if (openMenu === id) {
      closeMenus();
      return;
    }
    setMenu(id === "symbols" ? null : id);
    onSymbolPaletteOpenChange(id === "symbols");
  };

  useEffect(() => {
    if (!openMenu) return;
    const onDoc = (e: PointerEvent) => {
      if (!(e.target instanceof Node) || rootRef.current?.contains(e.target)) return;
      closeMenus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenus();
    };
    document.addEventListener("pointerdown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [openMenu, closeMenus]);

  const placingLabel = placingSymbolType ? getSymbolTypeDefinition(placingSymbolType).label : null;

  return (
    <div
      ref={rootRef}
      className="et2-canvas-toolbar"
    >
      <div
        className={[
          "flex h-7 items-center rounded-md ring-1 ring-inset",
          relationConnectMode ? "bg-amber-50 ring-amber-400" : "bg-white ring-slate-200",
        ].join(" ")}
      >
        <button
          type="button"
          className={[btnClass, "h-full rounded-r-none", relationConnectMode ? "text-amber-900" : ""].join(
            " ",
          )}
          title="Karten verbinden: Quelle, dann Ziel anklicken"
          aria-pressed={relationConnectMode}
          onClick={onToggleConnect}
        >
          <Spline className={iconClass} aria-hidden />
          <span className="hidden sm:inline">Verbinden</span>
        </button>
        <span className="h-4 w-px bg-slate-200" aria-hidden />
        <select
          className="h-full max-w-[8.75rem] cursor-pointer border-0 bg-transparent py-0 pl-1.5 pr-1 text-[11px] text-slate-700 outline-none"
          value={defaultRelationType}
          title="Typ für neue Verbindungen (Richtung: Quelle → Ziel)"
          aria-label="Typ für neue Verbindungen"
          onChange={(e) => onDefaultRelationTypeChange(e.target.value as TaskRelationType)}
        >
          {TASK_RELATION_TYPES.map((t) => (
            <option key={t} value={t}>
              {TASK_RELATION_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
      </div>

      <div className="relative">
        <button
          type="button"
          className={[
            btnClass,
            placingSymbolType || openMenu === "symbols" ? "bg-violet-50 text-violet-900" : "",
          ].join(" ")}
          title="Ablaufplan-, Use-Case- und Datenmodell-Symbole platzieren"
          aria-expanded={openMenu === "symbols"}
          aria-haspopup="menu"
          aria-controls={openMenu === "symbols" ? symbolsMenuId : undefined}
          onClick={() => toggleMenu("symbols")}
        >
          <Shapes className={iconClass} aria-hidden />
          <span className="hidden sm:inline">Symbole</span>
        </button>
        <ToolbarMenu id={symbolsMenuId} open={openMenu === "symbols"}>
          {SYMBOL_GROUPS.map((group) => (
            <div key={group} className="mb-1 last:mb-0">
              <p className="px-2.5 pb-0.5 pt-1 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                {SYMBOL_GROUP_LABELS[group]}
              </p>
              {listSymbolTypesByGroup(group).map((def) => (
                <button
                  key={def.id}
                  type="button"
                  role="menuitem"
                  className={[
                    menuItemClass,
                    placingSymbolType === def.id ? "bg-violet-50 text-violet-900" : "",
                  ].join(" ")}
                  onClick={() => onPickSymbol(def.id)}
                >
                  {def.label}
                </button>
              ))}
            </div>
          ))}
          {placingSymbolType ? (
            <button type="button" role="menuitem" className={menuItemClass} onClick={onCancelPlacing}>
              Platzieren abbrechen
            </button>
          ) : null}
        </ToolbarMenu>
      </div>

      <button
        type="button"
        className={btnClass}
        title="Gruppe: Rahmen um ausgewählte Karten, sonst in der Ansicht"
        aria-label="Gruppe anlegen"
        onClick={onAddGroup}
      >
        <SquareDashed className={iconClass} aria-hidden />
        <span className="hidden md:inline">Gruppe</span>
      </button>

      <ToolbarDivider />

      <button
        type="button"
        className={btnClass}
        title="Auswahl duplizieren (Strg/Cmd+D)"
        aria-label="Duplizieren"
        disabled={!canDuplicate}
        onClick={onDuplicate}
      >
        <Copy className={iconClass} aria-hidden />
      </button>

      {selectedCount >= 2 ? (
        <div className="relative">
          <button
            type="button"
            className={btnClass}
            title="Ausgewählte Karten ausrichten"
            aria-expanded={openMenu === "align"}
            aria-haspopup="menu"
            aria-controls={openMenu === "align" ? alignMenuId : undefined}
            onClick={() => toggleMenu("align")}
          >
            <AlignHorizontalJustifyCenter className={iconClass} aria-hidden />
            <span className="hidden sm:inline">Ausrichten</span>
          </button>
          <ToolbarMenu id={alignMenuId} open={openMenu === "align"} widthClass="w-52">
            {ALIGN_MODES_TWO.map((mode) => {
              const Icon = ALIGN_ICONS[mode];
              return (
                <button
                  key={mode}
                  type="button"
                  role="menuitem"
                  className={menuItemClass}
                  onClick={() => {
                    onAlign(mode);
                    closeMenus();
                  }}
                >
                  <Icon className={iconClass} aria-hidden />
                  {ALIGN_MODE_LABELS[mode]}
                </button>
              );
            })}
            {selectedCount >= 3
              ? ALIGN_MODES_THREE.map((mode) => {
                  const Icon = ALIGN_ICONS[mode];
                  return (
                    <button
                      key={mode}
                      type="button"
                      role="menuitem"
                      className={menuItemClass}
                      onClick={() => {
                        onAlign(mode);
                        closeMenus();
                      }}
                    >
                      <Icon className={iconClass} aria-hidden />
                      {ALIGN_MODE_LABELS[mode]}
                    </button>
                  );
                })
              : null}
          </ToolbarMenu>
        </div>
      ) : null}

      <ToolbarDivider />

      {canvasMaxDepth > 1 && onApplyCanvasDepth && onExpandCanvasDepth ? (
        <DepthLevelsControl
          label="Tiefe"
          maxLevel={canvasMaxDepth}
          onApplyLevel={onApplyCanvasDepth}
          onExpandAll={onExpandCanvasDepth}
          className="mx-1 hidden sm:flex"
        />
      ) : null}
      {contextDrilled && onToggleCanvasAncestors ? (
        <button
          type="button"
          className={[btnClass, canvasShowAncestors ? "text-sky-800" : ""].join(" ")}
          title="Vorfahren auf dem Canvas ein- oder ausblenden"
          onClick={onToggleCanvasAncestors}
        >
          ↑
        </button>
      ) : null}

      <button
        type="button"
        className={btnClass}
        title="Alles einpassen — alle Karten dieser Ebene sichtbar machen"
        aria-label="Alles einpassen"
        onClick={onFitAll}
      >
        <Maximize2 className={iconClass} aria-hidden />
      </button>
      <button
        type="button"
        className={btnClass}
        title="Ansicht zurücksetzen (Zoom 100 %)"
        aria-label="Ansicht zurücksetzen"
        onClick={onResetView}
      >
        <RotateCcw className={iconClass} aria-hidden />
      </button>

      <div className="relative">
        <button
          type="button"
          className={btnClass}
          title="Canvas exportieren"
          aria-expanded={openMenu === "export"}
          aria-haspopup="menu"
          aria-controls={openMenu === "export" ? exportMenuId : undefined}
          disabled={exportBusy}
          onClick={() => toggleMenu("export")}
        >
          {exportBusy ? (
            <Loader2 className={`${iconClass} animate-spin`} aria-hidden />
          ) : (
            <Download className={iconClass} aria-hidden />
          )}
          <span className="hidden sm:inline">{exportBusy ? "Export…" : "Export"}</span>
        </button>
        <ToolbarMenu id={exportMenuId} open={openMenu === "export"}>
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            onClick={() => {
              void Promise.resolve(onExportPrompt()).then(() => {
                setPromptCopied(true);
                window.setTimeout(() => setPromptCopied(false), 1200);
              });
            }}
          >
            <FileText className={iconClass} aria-hidden />
            {promptCopied ? "Prompt kopiert" : "Prompt kopieren"}
          </button>
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            disabled={exportBusy}
            onClick={() => {
              closeMenus();
              onExportPdf();
            }}
          >
            <FileType2 className={iconClass} aria-hidden />
            {pdfExporting ? "PDF…" : "PDF (Ansicht)"}
          </button>
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            disabled={exportBusy}
            onClick={() => {
              closeMenus();
              onExportPrint();
            }}
          >
            <Printer className={iconClass} aria-hidden />
            Drucken (Ansicht)
          </button>
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            disabled={exportBusy}
            onClick={() => {
              closeMenus();
              onExportPng();
            }}
          >
            <Image className={iconClass} aria-hidden />
            {imageExporting === "png" ? "PNG…" : "PNG (Ansicht)"}
          </button>
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            disabled={exportBusy}
            onClick={() => {
              closeMenus();
              onExportSvg();
            }}
          >
            <FileCode2 className={iconClass} aria-hidden />
            {imageExporting === "svg" ? "SVG…" : "SVG (Draw.io)"}
          </button>
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            onClick={() => {
              closeMenus();
              onExportMermaid();
            }}
          >
            <FileCode2 className={iconClass} aria-hidden />
            Mermaid exportieren
          </button>
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            onClick={() => {
              closeMenus();
              onImportMermaid();
            }}
          >
            <Upload className={iconClass} aria-hidden />
            Mermaid einfügen
          </button>
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            onClick={() => {
              closeMenus();
              onExportEt2v();
            }}
          >
            <FileText className={iconClass} aria-hidden />
            ET2V exportieren
          </button>
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            onClick={() => {
              closeMenus();
              onImportEt2v();
            }}
          >
            <Upload className={iconClass} aria-hidden />
            ET2V einfügen
          </button>
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            onClick={() => {
              onCopyDrawio();
            }}
          >
            <ClipboardCopy className={iconClass} aria-hidden />
            {drawioCopied ? "Draw.io kopiert" : "Nach Draw.io kopieren"}
          </button>
        </ToolbarMenu>
      </div>

      {placingLabel ? (
        <span className="ml-1 rounded bg-violet-100 px-2 py-0.5 text-[11px] text-violet-900">
          Klick: {placingLabel}
        </span>
      ) : null}
      {selectedCount > 1 ? (
        <span className="rounded bg-teal-100 px-2 py-0.5 text-[11px] text-teal-800">
          {selectedCount} ausgewählt
        </span>
      ) : null}

      <div className="ml-auto flex items-center">
        <button
          type="button"
          className={btnClass}
          title="Bedienung anzeigen"
          aria-label="Bedienung anzeigen"
          onClick={onOpenHelp}
        >
          <CircleHelp className={iconClass} aria-hidden />
        </button>
      </div>
    </div>
  );
}
