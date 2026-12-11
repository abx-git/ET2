"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo } from "react";

import {
  EMBED_HOST_PROTOCOL_VERSION,
  EMBED_LOAD_MESSAGE,
  EMBED_READY_MESSAGE,
} from "@/lib/embed-messages";
import {
  isAllowedEmbedHostOrigin,
  isEmbedHostedInParentWindow,
  readParentOriginsFromSearch,
} from "@/lib/embed-host-origin";
import { setWorkingFilePersistPaused } from "@/lib/working-file";

const TaskBoard = dynamic(
  () => import("@/components/task-board").then((m) => m.TaskBoard),
  {
    ssr: false,
    loading: () => <div className="h-dvh w-full bg-background" aria-busy="true" />,
  },
);

export default function EmbedPage() {
  const allowedParentOrigins = useMemo(() => {
    if (typeof window === "undefined") return [];
    return readParentOriginsFromSearch(window.location.search);
  }, []);

  useEffect(() => {
    setWorkingFilePersistPaused(true, "embed");
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const hosted = isEmbedHostedInParentWindow();
    if (hosted) {
      let disposed = false;
      let bridge: import("@/lib/embed-host-bridge").EmbedHostBridge | null = null;
      const onMessage = (event: MessageEvent) => {
        if (!isAllowedEmbedHostOrigin(event.origin, allowedParentOrigins)) return;
        bridge?.handleMessage(event);
      };
      window.addEventListener("message", onMessage);
      void import("@/lib/embed-host-bridge").then(({ createEmbedHostBridge }) => {
        if (disposed) return;
        bridge = createEmbedHostBridge({ allowedParentOrigins });
        bridge.postReady();
      });
      return () => {
        disposed = true;
        window.removeEventListener("message", onMessage);
        bridge?.dispose();
      };
    }

    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== EMBED_LOAD_MESSAGE || typeof event.data.json !== "string") return;
      void import("@/lib/embed-board-load").then(({ loadEmbedBoardFromText }) => {
        loadEmbedBoardFromText(event.data.json, { editable: event.data.editable === true });
      });
    };

    window.addEventListener("message", onMessage);
    window.parent.postMessage(
      { type: EMBED_READY_MESSAGE, hostProtocol: EMBED_HOST_PROTOCOL_VERSION },
      "*",
    );

    return () => window.removeEventListener("message", onMessage);
  }, [allowedParentOrigins]);

  return (
    <div className="h-dvh min-h-0 w-full overflow-hidden">
      <TaskBoard />
    </div>
  );
}