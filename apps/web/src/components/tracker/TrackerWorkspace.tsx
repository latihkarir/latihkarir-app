"use client";

import type { ApplicationStatus, SavedApplicationRecordDto } from "@lamarin/db";
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  GripHorizontal,
  LayoutGrid,
  List,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Undo2,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  type DragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, buttonVariants } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { SmartScrollRail } from "@/components/ui/SmartScrollRail";
import { getPortalDisplayLabel, WORK_MODE_LABELS, WORK_MODES } from "@/lib/catalog/format";
import {
  type NoteSaveState,
  TrackerCard,
  type TrackerDrawerTab,
  type TrackerViewMode,
} from "./TrackerCard";
import { TrackerDetailDrawer } from "./TrackerDetailDrawer";
import {
  APPLICATION_STATUS_LABELS,
  computeTrackerPipelineMetrics,
  filterAndSortTrackerItems,
  formatTrackerCsv,
  parseClientApiEnvelope,
  TRACKER_COLUMNS,
  TRACKER_SORT_OPTIONS,
  TRACKER_STATUS_SEQUENCE,
  type TrackerApplicationItem,
  type TrackerCoverLetterFilter,
  type TrackerSortOption,
  type TrackerStatusCounts,
  type TrackerStatusFilter,
  type TrackerWorkModeFilter,
} from "./tracker-constants";

export interface TrackerWorkspaceProps {
  initialItems: TrackerApplicationItem[];
  initialNextCursor: string | null;
  initialStatusCounts?: TrackerStatusCounts;
}

const TRACKER_PAGE_SIZE = 60;
const NOTES_DEBOUNCE_MS = 600;
const VIEW_MODE_STORAGE_KEY = "lamarin_tracker_view_mode";

function deriveStatusCountsFromItems(
  items: readonly TrackerApplicationItem[],
): TrackerStatusCounts {
  const counts: TrackerStatusCounts = {
    saved: 0,
    applied: 0,
    interview: 0,
    offer: 0,
    rejected: 0,
  };
  for (const item of items) {
    counts[item.status] += 1;
  }
  return counts;
}

function resolveInitialMobileStage(items: readonly TrackerApplicationItem[]): ApplicationStatus {
  const counts = deriveStatusCountsFromItems(items);
  for (const status of TRACKER_STATUS_SEQUENCE) {
    if (counts[status] > 0) {
      return status;
    }
  }
  return "saved";
}

export function TrackerWorkspace({
  initialItems,
  initialNextCursor,
  initialStatusCounts,
}: TrackerWorkspaceProps) {
  const [items, setItems] = useState<TrackerApplicationItem[]>(initialItems);
  const [statusCounts, setStatusCounts] = useState<TrackerStatusCounts>(
    () => initialStatusCounts ?? deriveStatusCountsFromItems(initialItems),
  );
  const [nextCursorByFilter, setNextCursorByFilter] = useState<
    Partial<Record<TrackerStatusFilter, string | null>>
  >(() => ({
    all: initialNextCursor,
  }));

  const [viewMode, setViewMode] = useState<TrackerViewMode>("kanban");
  const [statusFilter, setStatusFilter] = useState<TrackerStatusFilter>("all");
  const [portalFilter, setPortalFilter] = useState<string>("all");
  const [workModeFilter, setWorkModeFilter] = useState<TrackerWorkModeFilter>("all");
  const [coverLetterFilter, setCoverLetterFilter] = useState<TrackerCoverLetterFilter>("all");
  const [sortBy, setSortBy] = useState<TrackerSortOption>("recent");
  const [showMobileFilters, setShowMobileFilters] = useState<boolean>(false);
  const [mobileActiveStage, setMobileActiveStage] = useState<ApplicationStatus>(() =>
    resolveInitialMobileStage(initialItems),
  );
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [csvExported, setCsvExported] = useState<boolean>(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [moveFeedback, setMoveFeedback] = useState<{
    applicationId: string;
    jobTitle: string;
    fromStatus: ApplicationStatus;
    toStatus: ApplicationStatus;
  } | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>("");

  const [pendingStatusIds, setPendingStatusIds] = useState<Record<string, boolean>>({});
  const [pendingDeleteIds, setPendingDeleteIds] = useState<Record<string, boolean>>({});

  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const item of initialItems) {
      initial[item.id] = item.notes ?? "";
    }
    return initial;
  });
  const [noteSaveStates, setNoteSaveStates] = useState<Record<string, NoteSaveState>>({});

  // Kanban Drag & Drop state
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<{
    scope: "column" | "pill";
    status: ApplicationStatus;
  } | null>(null);
  const [justMovedId, setJustMovedId] = useState<string | null>(null);

  // Slide-over Detail & Cover Letter Drawer state
  const [drawerState, setDrawerState] = useState<{
    applicationId: string;
    tab: TrackerDrawerTab;
    focusNotesRequestKey?: number;
  } | null>(null);
  const [stagePickerItem, setStagePickerItem] = useState<TrackerApplicationItem | null>(null);
  const focusNotesSeqRef = useRef<number>(0);

  const itemsRef = useRef<TrackerApplicationItem[]>(items);
  itemsRef.current = items;

  const noteDraftsRef = useRef<Record<string, string>>(noteDrafts);
  noteDraftsRef.current = noteDrafts;

  const noteSaveStatesRef = useRef<Record<string, NoteSaveState>>(noteSaveStates);
  noteSaveStatesRef.current = noteSaveStates;

  const isMountedRef = useRef<boolean>(true);
  const deletedIdsRef = useRef<Set<string>>(new Set());
  const confirmedItemsRef = useRef<Map<string, TrackerApplicationItem>>(
    new Map(initialItems.map((entry) => [entry.id, entry])),
  );
  const statusSeqRef = useRef<Record<string, number>>({});
  const noteTimersRef = useRef<Record<string, number>>({});
  const noteSeqRef = useRef<Record<string, number>>({});
  const toastTimerRef = useRef<number | undefined>(undefined);
  const moveToastTimerRef = useRef<number | undefined>(undefined);
  const justMovedTimerRef = useRef<number | undefined>(undefined);
  const csvTimerRef = useRef<number | undefined>(undefined);

  const draggingIdRef = useRef<string | null>(null);
  const dragDepthRef = useRef<Record<string, number>>({});
  const kanbanBoardScrollRef = useRef<HTMLDivElement | null>(null);
  const pendingFocusGripIdRef = useRef<string | null>(null);

  useEffect(() => {
    const focusId = pendingFocusGripIdRef.current;
    if (!focusId) {
      return;
    }
    const movedItem = items.find((entry) => entry.id === focusId);
    if (!movedItem) {
      return;
    }
    pendingFocusGripIdRef.current = null;
    window.requestAnimationFrame(() => {
      const cardEl = document.querySelector<HTMLElement>(
        `[data-tracker-card-id="${movedItem.id}"]`,
      );
      const gripEl = cardEl?.querySelector<HTMLElement>("[data-drag-handle='true']");
      if (gripEl) {
        gripEl.focus({ preventScroll: true });
        cardEl?.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    });
  }, [items]);

  useEffect(() => {
    try {
      const savedMode = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (savedMode === "kanban" || savedMode === "list") {
        setViewMode(savedMode);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  useEffect(() => {
    if (!draggingId) {
      return;
    }

    const handleWindowDragCleanup = () => {
      draggingIdRef.current = null;
      dragDepthRef.current = {};
      setDraggingId(null);
      setDragOverTarget(null);
    };

    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        handleWindowDragCleanup();
      }
    };

    window.addEventListener("dragend", handleWindowDragCleanup);
    window.addEventListener("drop", handleWindowDragCleanup);
    window.addEventListener("keydown", handleWindowKeyDown);
    return () => {
      window.removeEventListener("dragend", handleWindowDragCleanup);
      window.removeEventListener("drop", handleWindowDragCleanup);
      window.removeEventListener("keydown", handleWindowKeyDown);
    };
  }, [draggingId]);

  function showToastError(message: string) {
    if (!isMountedRef.current) {
      return;
    }
    setToastError(message);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      if (isMountedRef.current) {
        setToastError(null);
      }
    }, 5000);
  }

  function dismissToastError() {
    window.clearTimeout(toastTimerRef.current);
    setToastError(null);
  }

  function showMoveFeedback(payload: {
    applicationId: string;
    jobTitle: string;
    fromStatus: ApplicationStatus;
    toStatus: ApplicationStatus;
  }) {
    if (!isMountedRef.current) {
      return;
    }
    setMoveFeedback(payload);
    setLiveAnnouncement(
      `Lamaran ${payload.jobTitle} dipindahkan ke tahap ${APPLICATION_STATUS_LABELS[payload.toStatus]}.`,
    );
    window.clearTimeout(moveToastTimerRef.current);
    moveToastTimerRef.current = window.setTimeout(() => {
      if (isMountedRef.current) {
        setMoveFeedback(null);
      }
    }, 5500);
  }

  function clearDragState() {
    draggingIdRef.current = null;
    dragDepthRef.current = {};
    setDraggingId(null);
    setDragOverTarget(null);
  }

  function flushPendingNotes(options: { keepalive?: boolean; unmount?: boolean } = {}) {
    const timers = noteTimersRef.current;
    const candidateIds = new Set<string>(Object.keys(timers));
    for (const [id, state] of Object.entries(noteSaveStatesRef.current)) {
      if (state === "dirty") {
        candidateIds.add(id);
      }
    }

    for (const applicationId of candidateIds) {
      const timerId = timers[applicationId];
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
        delete timers[applicationId];
      }
      if (deletedIdsRef.current.has(applicationId)) {
        continue;
      }

      const currentItem = itemsRef.current.find((entry) => entry.id === applicationId);
      if (!currentItem) {
        continue;
      }
      const currentDraft = noteDraftsRef.current[applicationId] ?? currentItem.notes ?? "";
      if (currentDraft === currentItem.notes) {
        continue;
      }

      if (options.unmount) {
        const endpoint = ["/api/applications", encodeURIComponent(applicationId)].join("/");
        void fetch(endpoint, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ notes: currentDraft }),
          keepalive: true,
        }).catch(() => {});
      } else {
        void persistApplicationNotes(applicationId, currentDraft, {
          keepalive: options.keepalive,
        });
      }
    }
  }

  const flushPendingNotesRef = useRef(flushPendingNotes);
  flushPendingNotesRef.current = flushPendingNotes;

  useEffect(() => {
    isMountedRef.current = true;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushPendingNotesRef.current({ keepalive: true });
      }
    };

    const handlePageHide = () => {
      flushPendingNotesRef.current({ keepalive: true });
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      isMountedRef.current = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      window.clearTimeout(toastTimerRef.current);
      window.clearTimeout(moveToastTimerRef.current);
      window.clearTimeout(justMovedTimerRef.current);
      window.clearTimeout(csvTimerRef.current);
      flushPendingNotesRef.current({ keepalive: true, unmount: true });
    };
  }, []);

  const pipelineMetrics = useMemo(
    () => computeTrackerPipelineMetrics(statusCounts),
    [statusCounts],
  );

  const availablePortals = useMemo(() => {
    const portalSet = new Set<string>();
    for (const item of items) {
      if (item.sourcePortal.trim().length > 0) {
        portalSet.add(item.sourcePortal);
      }
    }
    if (portalFilter !== "all") {
      portalSet.add(portalFilter);
    }
    return Array.from(portalSet).sort((a, b) =>
      getPortalDisplayLabel(a).localeCompare(getPortalDisplayLabel(b), "id"),
    );
  }, [items, portalFilter]);

  const filteredItems = useMemo(
    () =>
      filterAndSortTrackerItems(items, {
        searchQuery,
        statusFilter,
        portalFilter,
        workModeFilter,
        coverLetterFilter,
        sortBy,
        noteDrafts,
      }),
    [
      coverLetterFilter,
      items,
      noteDrafts,
      portalFilter,
      searchQuery,
      sortBy,
      statusFilter,
      workModeFilter,
    ],
  );

  const activeSecondaryFilterCount =
    (portalFilter !== "all" ? 1 : 0) +
    (workModeFilter !== "all" ? 1 : 0) +
    (coverLetterFilter !== "all" ? 1 : 0);

  const hasSearchOrSecondaryFilters =
    searchQuery.trim().length > 0 || activeSecondaryFilterCount > 0;

  const hasActiveFilters = hasSearchOrSecondaryFilters || statusFilter !== "all";

  const stageTabCounts = useMemo<TrackerStatusCounts>(() => {
    if (!hasSearchOrSecondaryFilters) {
      return statusCounts;
    }
    const preStatusItems = filterAndSortTrackerItems(items, {
      searchQuery,
      statusFilter: "all",
      portalFilter,
      workModeFilter,
      coverLetterFilter,
      sortBy,
      noteDrafts,
    });
    return deriveStatusCountsFromItems(preStatusItems);
  }, [
    coverLetterFilter,
    hasSearchOrSecondaryFilters,
    items,
    noteDrafts,
    portalFilter,
    searchQuery,
    sortBy,
    statusCounts,
    workModeFilter,
  ]);

  const stageTabTotal = hasSearchOrSecondaryFilters
    ? stageTabCounts.saved +
      stageTabCounts.applied +
      stageTabCounts.interview +
      stageTabCounts.offer +
      stageTabCounts.rejected
    : pipelineMetrics.totalAll;

  const visibleColumns = useMemo(() => {
    if (statusFilter === "all") {
      return TRACKER_COLUMNS;
    }
    return TRACKER_COLUMNS.filter((col) => col.status === statusFilter);
  }, [statusFilter]);

  const itemsByStatus = useMemo(() => {
    const grouped: Record<ApplicationStatus, TrackerApplicationItem[]> = {
      saved: [],
      applied: [],
      interview: [],
      offer: [],
      rejected: [],
    };
    for (const item of filteredItems) {
      grouped[item.status].push(item);
    }
    return grouped;
  }, [filteredItems]);

  const activeDrawerItem = useMemo(() => {
    if (!drawerState) {
      return null;
    }
    return items.find((entry) => entry.id === drawerState.applicationId) ?? null;
  }, [drawerState, items]);

  const drawerOrderedItems = useMemo(() => {
    if (viewMode === "list") {
      return filteredItems;
    }
    return [
      ...itemsByStatus.saved,
      ...itemsByStatus.applied,
      ...itemsByStatus.interview,
      ...itemsByStatus.offer,
      ...itemsByStatus.rejected,
    ];
  }, [filteredItems, itemsByStatus, viewMode]);

  const drawerNavigation = useMemo(() => {
    if (!activeDrawerItem) {
      return {
        hasPrev: false,
        hasNext: false,
        positionLabel: undefined,
        prevId: null as string | null,
        nextId: null as string | null,
      };
    }
    const list = drawerOrderedItems.length > 0 ? drawerOrderedItems : items;
    const index = list.findIndex((entry) => entry.id === activeDrawerItem.id);
    if (index === -1) {
      return {
        hasPrev: false,
        hasNext: false,
        positionLabel: undefined,
        prevId: null as string | null,
        nextId: null as string | null,
      };
    }
    return {
      hasPrev: index > 0,
      hasNext: index < list.length - 1,
      positionLabel: `${index + 1}/${list.length}`,
      prevId: index > 0 ? (list[index - 1]?.id ?? null) : null,
      nextId: index < list.length - 1 ? (list[index + 1]?.id ?? null) : null,
    };
  }, [activeDrawerItem, drawerOrderedItems, items]);

  function handleOpenDrawer(
    targetItem: TrackerApplicationItem,
    tab: TrackerDrawerTab = "notes",
    options?: { focusNotes?: boolean },
  ) {
    const focusNotesRequestKey = options?.focusNotes ? ++focusNotesSeqRef.current : undefined;
    setDrawerState({
      applicationId: targetItem.id,
      tab,
      focusNotesRequestKey,
    });
  }

  function handleDrawerNavigate(direction: "prev" | "next") {
    const targetId = direction === "prev" ? drawerNavigation.prevId : drawerNavigation.nextId;
    if (!targetId) {
      return;
    }
    flushPendingNotes();
    setDrawerState((prev) => (prev ? { applicationId: targetId, tab: prev.tab } : null));
  }

  async function handleStatusChange(
    applicationId: string,
    nextStatus: ApplicationStatus,
    options: { showFeedback?: boolean; highlightCard?: boolean; viaGripKeyboard?: boolean } = {},
  ) {
    const targetItem = itemsRef.current.find((entry) => entry.id === applicationId);
    if (!targetItem || targetItem.status === nextStatus) {
      return;
    }

    if (options.viaGripKeyboard) {
      pendingFocusGripIdRef.current = applicationId;
      if (statusFilter !== "all" && statusFilter !== nextStatus) {
        setStatusFilter("all");
      }
      setMobileActiveStage(nextStatus);
    }

    const previousItem = targetItem;
    const nextSeq = (statusSeqRef.current[applicationId] ?? 0) + 1;
    statusSeqRef.current[applicationId] = nextSeq;

    const optimisticAppliedAt =
      (nextStatus === "applied" || nextStatus === "interview" || nextStatus === "offer") &&
      !targetItem.appliedAt
        ? new Date().toISOString()
        : targetItem.appliedAt;

    setItems((prev) =>
      prev.map((entry) =>
        entry.id === applicationId
          ? {
              ...entry,
              status: nextStatus,
              appliedAt: optimisticAppliedAt,
              updatedAt: new Date().toISOString(),
            }
          : entry,
      ),
    );
    setStatusCounts((prev) => ({
      ...prev,
      [previousItem.status]: Math.max(0, prev[previousItem.status] - 1),
      [nextStatus]: prev[nextStatus] + 1,
    }));
    setPendingStatusIds((prev) => ({ ...prev, [applicationId]: true }));

    if (options.highlightCard) {
      setJustMovedId(applicationId);
      window.clearTimeout(justMovedTimerRef.current);
      justMovedTimerRef.current = window.setTimeout(() => {
        if (isMountedRef.current) {
          setJustMovedId(null);
        }
      }, 1500);
    }

    if (options.showFeedback) {
      showMoveFeedback({
        applicationId,
        jobTitle: targetItem.jobTitle,
        fromStatus: previousItem.status,
        toStatus: nextStatus,
      });
    } else {
      setLiveAnnouncement(
        `Lamaran ${targetItem.jobTitle} diubah ke tahap ${APPLICATION_STATUS_LABELS[nextStatus]}.`,
      );
    }

    try {
      const endpoint = ["/api/applications", encodeURIComponent(applicationId)].join("/");
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: nextStatus }),
      });

      const payload: unknown = await response.json().catch(() => null);
      const parsed = parseClientApiEnvelope<SavedApplicationRecordDto>(
        payload,
        response.ok,
        "Gagal memperbarui status lamaran.",
      );

      if (statusSeqRef.current[applicationId] !== nextSeq) {
        return;
      }

      if (!parsed.ok) {
        const fallbackItem = confirmedItemsRef.current.get(applicationId) ?? previousItem;
        setItems((prev) =>
          prev.map((entry) =>
            entry.id === applicationId
              ? {
                  ...entry,
                  status: fallbackItem.status,
                  appliedAt: fallbackItem.appliedAt,
                  updatedAt: fallbackItem.updatedAt,
                }
              : entry,
          ),
        );
        if (fallbackItem.status !== nextStatus) {
          setStatusCounts((prev) => ({
            ...prev,
            [nextStatus]: Math.max(0, prev[nextStatus] - 1),
            [fallbackItem.status]: prev[fallbackItem.status] + 1,
          }));
        }
        setMoveFeedback(null);
        showToastError(parsed.message);
        return;
      }

      if (parsed.data.status !== nextStatus) {
        setStatusCounts((prev) => ({
          ...prev,
          [nextStatus]: Math.max(0, prev[nextStatus] - 1),
          [parsed.data.status]: prev[parsed.data.status] + 1,
        }));
      }

      const confirmedSnapshot: TrackerApplicationItem = {
        ...previousItem,
        status: parsed.data.status,
        notes: parsed.data.notes,
        appliedAt: parsed.data.appliedAt,
        updatedAt: parsed.data.updatedAt,
      };
      confirmedItemsRef.current.set(applicationId, confirmedSnapshot);

      setItems((prev) =>
        prev.map((entry) =>
          entry.id === applicationId
            ? {
                ...entry,
                status: parsed.data.status,
                notes: parsed.data.notes,
                appliedAt: parsed.data.appliedAt,
                updatedAt: parsed.data.updatedAt,
              }
            : entry,
        ),
      );
    } catch {
      if (statusSeqRef.current[applicationId] === nextSeq) {
        const fallbackItem = confirmedItemsRef.current.get(applicationId) ?? previousItem;
        setItems((prev) =>
          prev.map((entry) =>
            entry.id === applicationId
              ? {
                  ...entry,
                  status: fallbackItem.status,
                  appliedAt: fallbackItem.appliedAt,
                  updatedAt: fallbackItem.updatedAt,
                }
              : entry,
          ),
        );
        if (fallbackItem.status !== nextStatus) {
          setStatusCounts((prev) => ({
            ...prev,
            [nextStatus]: Math.max(0, prev[nextStatus] - 1),
            [fallbackItem.status]: prev[fallbackItem.status] + 1,
          }));
        }
        setMoveFeedback(null);
        showToastError("Koneksi terputus saat memperbarui status lamaran.");
      }
    } finally {
      if (statusSeqRef.current[applicationId] === nextSeq) {
        setPendingStatusIds((prev) => {
          const next = { ...prev };
          delete next[applicationId];
          return next;
        });
      }
    }
  }

  async function handleDeleteApplication(applicationId: string) {
    if (pendingDeleteIds[applicationId]) {
      return;
    }

    const existingIndex = itemsRef.current.findIndex((entry) => entry.id === applicationId);
    if (existingIndex === -1) {
      return;
    }
    const removedItem = itemsRef.current[existingIndex];
    if (!removedItem) {
      return;
    }

    window.clearTimeout(noteTimersRef.current[applicationId]);
    delete noteTimersRef.current[applicationId];
    deletedIdsRef.current.add(applicationId);

    setPendingDeleteIds((prev) => ({ ...prev, [applicationId]: true }));
    setItems((prev) => prev.filter((entry) => entry.id !== applicationId));
    setStatusCounts((prev) => ({
      ...prev,
      [removedItem.status]: Math.max(0, prev[removedItem.status] - 1),
    }));
    setLiveAnnouncement(`Lamaran ${removedItem.jobTitle} dihapus dari pelacak.`);

    if (drawerState?.applicationId === applicationId) {
      setDrawerState(null);
    }

    try {
      const endpoint = ["/api/applications", encodeURIComponent(applicationId)].join("/");
      const response = await fetch(endpoint, {
        method: "DELETE",
      });
      const payload: unknown = await response.json().catch(() => null);
      const parsed = parseClientApiEnvelope<{ deleted: boolean }>(
        payload,
        response.ok,
        "Gagal menghapus lamaran dari pelacak.",
      );

      if (!parsed.ok) {
        deletedIdsRef.current.delete(applicationId);
        setItems((prev) => {
          if (prev.some((entry) => entry.id === removedItem.id)) {
            return prev;
          }
          const restored = [...prev];
          restored.splice(Math.min(existingIndex, restored.length), 0, removedItem);
          return restored;
        });
        setStatusCounts((prev) => ({
          ...prev,
          [removedItem.status]: prev[removedItem.status] + 1,
        }));
        showToastError(parsed.message);
      }
    } catch {
      deletedIdsRef.current.delete(applicationId);
      setItems((prev) => {
        if (prev.some((entry) => entry.id === removedItem.id)) {
          return prev;
        }
        const restored = [...prev];
        restored.splice(Math.min(existingIndex, restored.length), 0, removedItem);
        return restored;
      });
      setStatusCounts((prev) => ({
        ...prev,
        [removedItem.status]: prev[removedItem.status] + 1,
      }));
      showToastError("Koneksi terputus saat menghapus lamaran.");
    } finally {
      setPendingDeleteIds((prev) => {
        const next = { ...prev };
        delete next[applicationId];
        return next;
      });
    }
  }

  async function persistApplicationNotes(
    applicationId: string,
    notesText: string,
    options: { keepalive?: boolean } = {},
  ) {
    const seq = (noteSeqRef.current[applicationId] ?? 0) + 1;
    noteSeqRef.current[applicationId] = seq;

    if (isMountedRef.current) {
      setNoteSaveStates((prev) => ({ ...prev, [applicationId]: "saving" }));
    }

    try {
      const endpoint = ["/api/applications", encodeURIComponent(applicationId)].join("/");
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ notes: notesText }),
        keepalive: options.keepalive,
      });

      const payload: unknown = await response.json().catch(() => null);
      const parsed = parseClientApiEnvelope<SavedApplicationRecordDto>(
        payload,
        response.ok,
        "Gagal menyimpan catatan lamaran.",
      );

      if (!isMountedRef.current || noteSeqRef.current[applicationId] !== seq) {
        return;
      }

      if (!parsed.ok) {
        setNoteSaveStates((prev) => ({ ...prev, [applicationId]: "error" }));
        showToastError(parsed.message);
        return;
      }

      const confirmedPrev = confirmedItemsRef.current.get(applicationId);
      if (confirmedPrev) {
        confirmedItemsRef.current.set(applicationId, {
          ...confirmedPrev,
          notes: parsed.data.notes,
          updatedAt: parsed.data.updatedAt,
        });
      }

      setItems((prev) =>
        prev.map((entry) =>
          entry.id === applicationId
            ? {
                ...entry,
                notes: parsed.data.notes,
                updatedAt: parsed.data.updatedAt,
              }
            : entry,
        ),
      );
      setNoteSaveStates((prev) => ({
        ...prev,
        [applicationId]: noteDraftsRef.current[applicationId] === notesText ? "saved" : "dirty",
      }));
    } catch {
      if (isMountedRef.current && noteSeqRef.current[applicationId] === seq) {
        setNoteSaveStates((prev) => ({ ...prev, [applicationId]: "error" }));
        showToastError("Koneksi terputus saat menyimpan catatan lamaran.");
      }
    }
  }

  function handleNotesChange(applicationId: string, nextValue: string) {
    setNoteDrafts((prev) => ({ ...prev, [applicationId]: nextValue }));
    setNoteSaveStates((prev) => ({ ...prev, [applicationId]: "dirty" }));

    window.clearTimeout(noteTimersRef.current[applicationId]);
    noteTimersRef.current[applicationId] = window.setTimeout(() => {
      delete noteTimersRef.current[applicationId];
      void persistApplicationNotes(applicationId, nextValue);
    }, NOTES_DEBOUNCE_MS);
  }

  function handleNotesBlur(applicationId: string) {
    const timerId = noteTimersRef.current[applicationId];
    const currentItem = itemsRef.current.find((entry) => entry.id === applicationId);
    const currentDraft = noteDraftsRef.current[applicationId] ?? "";

    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      delete noteTimersRef.current[applicationId];
    }

    if (currentItem && currentItem.notes !== currentDraft) {
      void persistApplicationNotes(applicationId, currentDraft);
    }
  }

  function handleInsertNoteTemplate(applicationId: string, snippet: string) {
    const existing = noteDraftsRef.current[applicationId] ?? "";
    const trimmed = existing.trim();
    const combined = trimmed.length === 0 ? snippet : `${trimmed}\n${snippet}`;
    const bounded = combined.slice(0, 2000);
    handleNotesChange(applicationId, bounded);
  }

  function handleViewModeChange(nextMode: TrackerViewMode) {
    if (nextMode !== viewMode) {
      flushPendingNotes();
      setViewMode(nextMode);
      try {
        window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, nextMode);
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  function handleStatusFilterChange(nextFilter: TrackerStatusFilter) {
    if (nextFilter !== statusFilter) {
      flushPendingNotes();
      setStatusFilter(nextFilter);
      if (nextFilter !== "all") {
        setMobileActiveStage(nextFilter);
      }
    }
  }

  function handleMobileStageChange(nextStage: ApplicationStatus) {
    if (nextStage !== mobileActiveStage) {
      flushPendingNotes();
      setMobileActiveStage(nextStage);
    }
  }

  function handleResetAllFilters() {
    setSearchQuery("");
    handleStatusFilterChange("all");
    setPortalFilter("all");
    setWorkModeFilter("all");
    setCoverLetterFilter("all");
  }

  function handleExportCsv() {
    const sourceItems = filteredItems.length > 0 ? filteredItems : items;
    if (sourceItems.length === 0) {
      return;
    }
    const csvContent = formatTrackerCsv(sourceItems, noteDrafts);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const todayIso = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.setAttribute("download", `lamarin-tracker-${todayIso}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setCsvExported(true);
    setLiveAnnouncement(`File CSV (${sourceItems.length} lamaran) berhasil diunduh.`);
    window.clearTimeout(csvTimerRef.current);
    csvTimerRef.current = window.setTimeout(() => {
      if (isMountedRef.current) {
        setCsvExported(false);
      }
    }, 2500);
  }

  // Drag & Drop handlers
  function handleDragStartCard(event: DragEvent<HTMLElement>, item: TrackerApplicationItem) {
    draggingIdRef.current = item.id;
    dragDepthRef.current = {};
    window.clearTimeout(justMovedTimerRef.current);
    setJustMovedId(null);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", item.id);
    event.dataTransfer.setData("application/x-lamarin-tracker-id", item.id);

    const startedId = item.id;
    window.requestAnimationFrame(() => {
      if (isMountedRef.current && draggingIdRef.current === startedId) {
        setDraggingId(startedId);
      }
    });
  }

  function handleDragEndCard() {
    clearDragState();
  }

  function handleStageDragEnter(
    event: DragEvent<HTMLElement>,
    scope: "column" | "pill",
    status: ApplicationStatus,
  ) {
    if (!draggingIdRef.current) {
      return;
    }
    event.preventDefault();
    const key = `${scope}:${status}`;
    for (const existingKey of Object.keys(dragDepthRef.current)) {
      if (existingKey !== key) {
        dragDepthRef.current[existingKey] = 0;
      }
    }
    dragDepthRef.current[key] = (dragDepthRef.current[key] ?? 0) + 1;

    const draggedItem = itemsRef.current.find((entry) => entry.id === draggingIdRef.current);
    if (draggedItem && draggedItem.status !== status) {
      setDragOverTarget({ scope, status });
    } else {
      setDragOverTarget(null);
    }
  }

  function autoScrollKanbanOnDrag(clientX: number, clientY: number) {
    const container = kanbanBoardScrollRef.current;
    if (container && container.scrollWidth > container.clientWidth) {
      const rect = container.getBoundingClientRect();
      const edgeThreshold = 68;
      if (clientX < rect.left + edgeThreshold) {
        container.scrollLeft -= 16;
      } else if (clientX > rect.right - edgeThreshold) {
        container.scrollLeft += 16;
      }
    }

    const verticalThreshold = 96;
    if (clientY > 0 && clientY < verticalThreshold) {
      window.scrollBy({ top: -14 });
    } else if (clientY > window.innerHeight - verticalThreshold) {
      window.scrollBy({ top: 14 });
    }
  }

  function handleStageDragOver(
    event: DragEvent<HTMLElement>,
    scope: "column" | "pill",
    status: ApplicationStatus,
  ) {
    if (!draggingIdRef.current) {
      return;
    }
    event.preventDefault();
    autoScrollKanbanOnDrag(event.clientX, event.clientY);
    const draggedItem = itemsRef.current.find((entry) => entry.id === draggingIdRef.current);
    const canDropHere = Boolean(draggedItem && draggedItem.status !== status);
    event.dataTransfer.dropEffect = canDropHere ? "move" : "none";
    if (canDropHere) {
      setDragOverTarget((prev) =>
        prev && prev.scope === scope && prev.status === status ? prev : { scope, status },
      );
    } else {
      setDragOverTarget((prev) => (prev ? null : prev));
    }
  }

  function handleStageDragLeave(
    event: DragEvent<HTMLElement>,
    scope: "column" | "pill",
    status: ApplicationStatus,
  ) {
    const key = `${scope}:${status}`;
    if (event.relatedTarget instanceof Node) {
      if (event.currentTarget.contains(event.relatedTarget)) {
        dragDepthRef.current[key] = Math.max(1, (dragDepthRef.current[key] ?? 1) - 1);
        return;
      }
      dragDepthRef.current[key] = 0;
      setDragOverTarget((prev) =>
        prev && prev.scope === scope && prev.status === status ? null : prev,
      );
      return;
    }

    const nextCount = Math.max(0, (dragDepthRef.current[key] ?? 1) - 1);
    dragDepthRef.current[key] = nextCount;
    if (nextCount === 0) {
      setDragOverTarget((prev) =>
        prev && prev.scope === scope && prev.status === status ? null : prev,
      );
    }
  }

  function handleStageDrop(event: DragEvent<HTMLElement>, targetStatus: ApplicationStatus) {
    event.preventDefault();
    const droppedId =
      draggingIdRef.current ||
      event.dataTransfer.getData("application/x-lamarin-tracker-id") ||
      event.dataTransfer.getData("text/plain");

    clearDragState();

    if (!droppedId) {
      return;
    }

    const draggedItem = itemsRef.current.find((entry) => entry.id === droppedId);
    if (!draggedItem || draggedItem.status === targetStatus) {
      return;
    }

    if (statusFilter !== "all" && statusFilter !== targetStatus) {
      setStatusFilter("all");
    }
    setMobileActiveStage(targetStatus);
    void handleStatusChange(droppedId, targetStatus, {
      showFeedback: true,
      highlightCard: true,
    });
  }

  function scrollKanbanBoardBy(deltaX: number) {
    const container = kanbanBoardScrollRef.current;
    if (!container) {
      return;
    }
    container.scrollBy({ left: deltaX, behavior: "smooth" });
  }

  const activeNextCursor = useMemo(() => {
    const allCursor = nextCursorByFilter.all ?? null;
    if (allCursor === null) {
      return null;
    }
    if (statusFilter === "all") {
      return allCursor;
    }
    const filterCursor = nextCursorByFilter[statusFilter];
    return filterCursor !== undefined ? filterCursor : allCursor;
  }, [nextCursorByFilter, statusFilter]);

  async function handleLoadMore() {
    if (!activeNextCursor || isLoadingMore) {
      return;
    }

    const requestFilter = statusFilter;
    setIsLoadingMore(true);
    try {
      const params = new URLSearchParams();
      params.set("cursor", activeNextCursor);
      params.set("limit", String(TRACKER_PAGE_SIZE));
      if (requestFilter !== "all") {
        params.set("status", requestFilter);
      }
      const endpoint = ["/api/applications", params.toString()].join("?");

      const response = await fetch(endpoint, { method: "GET" });
      const payload: unknown = await response.json().catch(() => null);
      const parsed = parseClientApiEnvelope<TrackerApplicationItem[]>(
        payload,
        response.ok,
        "Gagal memuat lamaran berikutnya.",
      );

      if (!parsed.ok) {
        showToastError(parsed.message);
        return;
      }

      const incomingItems = parsed.data;
      for (const row of incomingItems) {
        if (!confirmedItemsRef.current.has(row.id)) {
          confirmedItemsRef.current.set(row.id, row);
        }
      }
      setItems((prev) => {
        const seen = new Set(prev.map((entry) => entry.id));
        const merged = [...prev];
        for (const row of incomingItems) {
          if (!seen.has(row.id)) {
            seen.add(row.id);
            merged.push(row);
          }
        }
        return merged;
      });
      setNoteDrafts((prev) => {
        const next = { ...prev };
        for (const row of incomingItems) {
          if (next[row.id] === undefined) {
            next[row.id] = row.notes ?? "";
          }
        }
        return next;
      });
      if (parsed.meta?.statusCounts) {
        setStatusCounts(parsed.meta.statusCounts);
      }
      setNextCursorByFilter((prev) => ({
        ...prev,
        [requestFilter]: parsed.meta?.nextCursor ?? null,
      }));
    } catch {
      showToastError("Koneksi terputus saat memuat daftar lamaran.");
    } finally {
      setIsLoadingMore(false);
    }
  }

  const draggedItem = draggingId ? (items.find((entry) => entry.id === draggingId) ?? null) : null;

  const weeklyGoalTarget = 5;
  const weeklyActiveCount = statusCounts.applied + statusCounts.interview + statusCounts.offer;
  const weeklyGoalPct = Math.min(100, Math.round((weeklyActiveCount / weeklyGoalTarget) * 100));
  const weeklyGoalRemaining = Math.max(0, weeklyGoalTarget - weeklyActiveCount);
  const responseRatePct = pipelineMetrics.interviewRatePercent ?? 0;

  const pipelineSteps: ReadonlyArray<{
    index: string;
    status: ApplicationStatus;
    name: string;
    sub: string;
    count: number;
    dotClass: string;
    barClass: string;
    activeClasses: string;
  }> = [
    {
      index: "01",
      status: "saved",
      name: "Disimpan",
      sub: "Siap dikirim",
      count: statusCounts.saved,
      dotClass: "bg-[#64748B]",
      barClass: "bg-[#64748B]",
      activeClasses: "border-crimson bg-surface shadow-[0_8px_20px_rgba(197,0,0,0.12)]",
    },
    {
      index: "02",
      status: "applied",
      name: "Dilamar",
      sub: "Menunggu HRD",
      count: statusCounts.applied,
      dotClass: "bg-crimson",
      barClass: "bg-crimson",
      activeClasses: "border-crimson bg-surface shadow-[0_8px_20px_rgba(197,0,0,0.12)]",
    },
    {
      index: "03",
      status: "interview",
      name: "Wawancara",
      sub: "Tes & interview",
      count: statusCounts.interview,
      dotClass: "bg-[#D97706]",
      barClass: "bg-[#D97706]",
      activeClasses: "border-crimson bg-surface shadow-[0_8px_20px_rgba(197,0,0,0.12)]",
    },
    {
      index: "04",
      status: "offer",
      name: "Penawaran",
      sub: "Offering masuk",
      count: statusCounts.offer,
      dotClass: "bg-[#059669]",
      barClass: "bg-[#059669]",
      activeClasses: "border-crimson bg-surface shadow-[0_8px_20px_rgba(197,0,0,0.12)]",
    },
  ];

  return (
    <div className="min-h-[calc(100vh-144px)] bg-canvas-alt">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <section className="mx-auto w-full max-w-[1440px] space-y-[18px] px-4 py-5 tablet:px-6 desktop:px-10">
        {/* Unified 2-Column Workspace Hero (White Pipeline Card + Obsidian Focus Card) */}
        <section
          aria-label="Ringkasan dan Target Pelacak Lamaran"
          className="grid grid-cols-1 items-stretch gap-[18px] desktop:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]"
        >
          <div className="flex min-w-0 flex-col justify-between gap-[18px] rounded-[20px] border border-hairline bg-surface p-5 shadow-[0_10px_26px_rgba(20,20,20,0.04)] tablet:px-6 tablet:py-[22px]">
            <div className="flex flex-col justify-between gap-3 tablet:flex-row tablet:items-start">
              <div className="min-w-0 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.08em] text-crimson uppercase">
                  PELACAK LAMARAN &middot; GRATIS 0 KREDIT
                </span>
                <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink tablet:text-[30px] tablet:leading-tight">
                  Pelacak Lamaran Kerja
                </h1>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  Kelola seluruh proses lamaran dari tersimpan hingga penawaran kerja — seret kartu
                  di papan atau ubah tahap dalam 1 klik.
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {items.length > 0 ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleExportCsv}
                    className="min-h-[44px] flex-1 tablet:min-h-[38px] tablet:flex-initial"
                  >
                    {csvExported ? (
                      <>
                        <Check className="h-4 w-4 text-match" aria-hidden="true" />
                        <span className="text-match">CSV Diunduh</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>Ekspor CSV</span>
                      </>
                    )}
                  </Button>
                ) : null}

                <Link
                  href="/jobs"
                  className={buttonVariants({
                    variant: "primary",
                    size: "sm",
                    className: "min-h-[44px] flex-1 tablet:min-h-[38px] tablet:flex-initial",
                  })}
                >
                  <span>Cari Lowongan</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Pipeline Stats + 4-Stage Clickable KPI Pipeline */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    Total:{" "}
                    <strong className="tnum-strict font-extrabold text-ink">
                      {pipelineMetrics.totalAll}
                    </strong>
                  </span>
                  <span aria-hidden="true" className="text-border-strong">
                    &middot;
                  </span>
                  <span>
                    Rasio Respon:{" "}
                    <strong className="tnum-strict font-extrabold text-ink">
                      {responseRatePct}%
                    </strong>
                  </span>
                </div>

                {statusFilter !== "all" ? (
                  <button
                    type="button"
                    onClick={() => handleStatusFilterChange("all")}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-crimson-border bg-crimson-soft px-2.5 py-0.5 text-[11px] font-bold text-crimson transition-colors hover:bg-crimson-tint"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Reset Filter Tahap</span>
                  </button>
                ) : null}
              </div>

              {/* Mobile horizontal snap rail; Tablet+ 4-col grid */}
              <div className="tablet:hidden">
                <SmartScrollRail
                  surface="surface"
                  ariaLabel="Filter tahap utama pipeline"
                  trackClassName="snap-x snap-mandatory pb-1"
                >
                  {pipelineSteps.map((step) => {
                    const isSelected = statusFilter === step.status;
                    return (
                      <button
                        key={step.status}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => handleStatusFilterChange(isSelected ? "all" : step.status)}
                        className={cn(
                          "relative flex w-[156px] shrink-0 snap-start cursor-pointer flex-col overflow-hidden rounded-[14px] border px-3.5 py-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson",
                          isSelected
                            ? step.activeClasses
                            : "border-hairline bg-surface-input hover:border-crimson/40 hover:bg-surface",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn("absolute inset-x-0 top-0 h-[3px]", step.barClass)}
                        />
                        <div className="mt-0.5 flex w-full items-baseline justify-between gap-1.5">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-ink-muted">
                            <span
                              aria-hidden="true"
                              className={cn("h-2 w-2 rounded-full", step.dotClass)}
                            />
                            <span className="tnum-strict">{step.index}</span>
                          </span>
                          <strong
                            className={cn(
                              "tnum-strict text-xl leading-[1.1] font-extrabold",
                              isSelected ? "text-crimson" : "text-ink",
                            )}
                          >
                            {step.count}
                          </strong>
                        </div>
                        <span
                          className={cn(
                            "mt-2 text-xs font-extrabold",
                            isSelected ? "text-crimson" : "text-ink",
                          )}
                        >
                          {step.name}
                        </span>
                        <small className="mt-0.5 text-[11px] text-ink-muted">{step.sub}</small>
                      </button>
                    );
                  })}
                </SmartScrollRail>
              </div>

              <fieldset className="hidden grid-cols-4 gap-2.5 tablet:grid">
                <legend className="sr-only">Filter tahap utama pipeline</legend>
                {pipelineSteps.map((step) => {
                  const isSelected = statusFilter === step.status;
                  return (
                    <button
                      key={step.status}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleStatusFilterChange(isSelected ? "all" : step.status)}
                      className={cn(
                        "group relative flex cursor-pointer flex-col overflow-hidden rounded-[14px] border px-[13px] py-3 text-left transition-all hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson",
                        isSelected
                          ? step.activeClasses
                          : "border-hairline bg-surface-input hover:border-crimson/40 hover:bg-surface",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn("absolute inset-x-0 top-0 h-[3px]", step.barClass)}
                      />
                      <div className="mt-0.5 flex w-full items-baseline justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-ink-muted">
                          <span
                            aria-hidden="true"
                            className={cn("h-2 w-2 rounded-full", step.dotClass)}
                          />
                          <span className="tnum-strict">{step.index}</span>
                        </span>
                        <strong
                          className={cn(
                            "tnum-strict text-[20px] leading-[1.1] font-extrabold",
                            isSelected ? "text-crimson" : "text-ink",
                          )}
                        >
                          {step.count}
                        </strong>
                      </div>
                      <span
                        className={cn(
                          "mt-2 text-xs font-extrabold",
                          isSelected ? "text-crimson" : "text-ink",
                        )}
                      >
                        {step.name}
                      </span>
                      <small className="mt-[3px] text-[11px] text-ink-muted">{step.sub}</small>
                    </button>
                  );
                })}
              </fieldset>
            </div>
          </div>

          {/* Right Aside: Obsidian Focus & Weekly Goal Card */}
          <aside
            aria-label="Target Mingguan dan Saran Aksi"
            className="flex flex-col justify-between gap-3 rounded-[20px] bg-[radial-gradient(260px_150px_at_90%_8%,rgba(231,0,0,0.24),transparent_72%),#141414] p-5 text-white shadow-[0_18px_36px_rgba(20,20,20,0.14)] tablet:px-[22px] tablet:py-5"
          >
            <div>
              <div className="flex items-start justify-between gap-2.5">
                <div>
                  <span className="mb-[3px] block text-[10.5px] font-extrabold tracking-[0.08em] text-[#FCA5A5] uppercase">
                    FOKUS MINGGU INI
                  </span>
                  <strong className="text-[17px] font-extrabold text-white">
                    <span className="tnum-strict">{weeklyActiveCount}</span> /{" "}
                    <span className="tnum-strict">{weeklyGoalTarget}</span> lamaran aktif
                  </strong>
                </div>
                <span className="tnum-strict inline-flex items-center rounded-full border border-white/18 bg-white/10 px-2.5 py-1 text-xs font-extrabold text-white">
                  {weeklyGoalPct}%
                </span>
              </div>

              <div className="mt-3 h-[7px] w-full overflow-hidden rounded-full bg-white/14">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-crimson-bright to-[#FF6B6B] transition-all duration-300"
                  style={{ width: `${weeklyGoalPct}%` }}
                />
              </div>

              <p className="mt-2.5 text-xs text-white/78">
                {weeklyGoalRemaining === 0
                  ? "Target minggu ini tercapai! Pertahankan momentum follow-up HRD."
                  : `${weeklyGoalRemaining} lagi untuk capai target minggu ini!`}
              </p>
            </div>

            <div className="rounded-[14px] border border-white/12 bg-white/[0.07] px-3.5 py-[13px]">
              <span className="mb-1 block text-[10px] font-extrabold tracking-[0.08em] text-[#FCA5A5] uppercase">
                SARAN AKSI HARI INI
              </span>
              <p className="mb-3 text-[12.5px] leading-[1.48] text-white/90">
                {statusCounts.interview > 0
                  ? "Siapkan poin jawaban & catatan pertanyaan untuk jadwal wawancara terdekatmu."
                  : statusCounts.saved > 0
                    ? "Kamu punya lowongan tersimpan yang siap dikirim — lengkapi draf surat lamaranmu sekarang."
                    : "Jelajahi katalog lowongan resmi dan simpan posisi incaranmu ke Tracker."}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  href="/jobs"
                  className="text-xs font-extrabold text-[#FCA5A5] transition-colors hover:text-white"
                >
                  Jelajahi Loker &rarr;
                </Link>
                <Link
                  href="/jobs"
                  className="inline-flex items-center rounded-full bg-crimson px-3 py-1.5 text-[11.5px] font-extrabold text-white transition-colors hover:bg-crimson-bright"
                >
                  + Tambah Loker
                </Link>
              </div>
            </div>
          </aside>
        </section>

        {/* Error Toast */}
        {toastError ? (
          <div
            role="alert"
            aria-live="polite"
            className="flex items-center justify-between gap-3 rounded-[14px] border border-danger-border bg-danger-soft px-4 py-2.5 text-xs font-medium text-danger"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{toastError}</span>
            </div>
            <button
              type="button"
              onClick={dismissToastError}
              aria-label="Tutup pemberitahuan galat"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full text-danger transition-colors hover:bg-crimson-tint tablet:min-h-[32px] tablet:min-w-[32px]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* Empty State vs Active Workspace */}
        {items.length === 0 && pipelineMetrics.totalAll === 0 ? (
          <div className="rounded-[24px] border border-dashed border-border bg-surface px-6 py-14 text-center shadow-card">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[14px] border border-crimson-border bg-crimson-soft text-crimson">
              <Bookmark className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-extrabold text-ink">
              Belum Ada Lamaran yang Dipantau
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-ink-secondary">
              Simpan lowongan yang menarik dari katalog agar kamu bisa melacak progres lamaran,
              seret kartu antar tahap, mencatat kontak rekruter, dan menyusun surat lamaran instan.
            </p>
            <Link
              href="/jobs"
              className={buttonVariants({
                variant: "primary",
                size: "lg",
                className: "mt-6 min-h-[44px]",
              })}
            >
              <span>Jelajahi Katalog Lowongan</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            {/* Interactive Pipeline Distribution Bar */}
            <div className="rounded-[18px] border border-hairline bg-surface px-4 py-3 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-ink">Alur Pipeline Lamaran</span>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-secondary">
                  <span>
                    <strong className="tnum-strict font-bold text-crimson">
                      {pipelineMetrics.activePipelineCount}
                    </strong>{" "}
                    sedang aktif diproses
                  </span>
                  {statusCounts.offer > 0 ? (
                    <span>
                      <strong className="tnum-strict font-bold text-match">
                        {statusCounts.offer}
                      </strong>{" "}
                      penawaran
                    </span>
                  ) : null}
                  {statusCounts.rejected > 0 ? (
                    <span>
                      <strong className="tnum-strict font-bold text-danger">
                        {statusCounts.rejected}
                      </strong>{" "}
                      belum lolos
                    </span>
                  ) : null}
                </div>
              </div>

              <div
                role="img"
                aria-label={`Distribusi alur lamaran: ${pipelineMetrics.segments
                  .map((seg) => `${seg.label} ${seg.count}`)
                  .join(", ")}`}
                className="mt-2 flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-canvas"
              >
                {pipelineMetrics.segments.map((seg) =>
                  seg.count > 0 ? (
                    <div
                      key={seg.status}
                      style={{ flexGrow: seg.count }}
                      title={`${seg.label}: ${seg.count} lamaran (${seg.percent}%)`}
                      className={cn(
                        "h-full min-w-[6px] transition-opacity",
                        seg.barColorClass,
                        statusFilter !== "all" && statusFilter !== seg.status && "opacity-35",
                      )}
                    />
                  ) : null,
                )}
              </div>
            </div>

            {/* Toolbar: Search + Filters + Rejected Toggle + View Switcher + SmartScrollRail Stage Tabs */}
            <div className="rounded-[20px] border border-hairline bg-surface p-3.5 shadow-card">
              <div className="flex flex-col gap-2.5 tablet:flex-row tablet:flex-wrap tablet:items-center tablet:justify-between desktop:flex-nowrap">
                {/* Search input */}
                <div className="relative order-1 w-full min-w-0 tablet:min-w-[220px] tablet:flex-1 desktop:min-w-[220px] desktop:max-w-[320px]">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="tracker-search-input"
                    name="q"
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Cari nama posisi, perusahaan, atau portal..."
                    aria-label="Cari posisi, perusahaan, kota, atau catatan di pelacak"
                    className="min-h-[44px] w-full rounded-full border border-input-border bg-surface-input pr-12 pl-10 text-sm text-ink placeholder:text-ink-muted transition-colors focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/20 tablet:min-h-[38px] tablet:pr-9"
                  />
                  {searchQuery.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Hapus kata kunci pencarian"
                      className="absolute top-1/2 right-1 inline-flex min-h-[40px] min-w-[40px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-mist tablet:min-h-[30px] tablet:min-w-[30px]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                {/* Mobile compact row: Filter toggle + Sort select */}
                <div className="order-2 flex items-center gap-2 tablet:hidden">
                  <button
                    type="button"
                    aria-expanded={showMobileFilters}
                    onClick={() => setShowMobileFilters((prev) => !prev)}
                    className={cn(
                      "inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson",
                      showMobileFilters || activeSecondaryFilterCount > 0
                        ? "border-crimson bg-crimson-soft text-crimson"
                        : "border-input-border bg-surface text-ink-secondary",
                    )}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Filter</span>
                    {activeSecondaryFilterCount > 0 ? (
                      <span className="tnum-strict inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-crimson px-1 text-[10px] font-bold text-white">
                        {activeSecondaryFilterCount}
                      </span>
                    ) : null}
                  </button>

                  <select
                    id="tracker-sort-mobile"
                    name="sortMobile"
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value as TrackerSortOption)}
                    aria-label="Urutkan daftar lamaran (seluler)"
                    className="min-h-[44px] min-w-0 flex-1 cursor-pointer rounded-full border border-input-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors focus:border-crimson focus:outline-none focus:ring-2 focus:ring-crimson/20"
                  >
                    {TRACKER_SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        Urutkan: {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Secondary filters */}
                <div
                  className={cn(
                    "order-3 gap-2 tablet:flex tablet:w-full tablet:flex-wrap tablet:items-center desktop:order-2 desktop:w-auto desktop:flex-nowrap",
                    showMobileFilters ? "grid grid-cols-2" : "hidden",
                  )}
                >
                  <select
                    id="tracker-portal-filter"
                    name="portal"
                    value={portalFilter}
                    onChange={(event) => setPortalFilter(event.target.value)}
                    aria-label="Filter portal lowongan"
                    className="min-h-[44px] cursor-pointer rounded-full border border-input-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors focus:border-crimson focus:outline-none focus:ring-2 focus:ring-crimson/20 tablet:min-h-[38px]"
                  >
                    <option value="all">Semua Portal</option>
                    {availablePortals.map((portal) => (
                      <option key={portal} value={portal}>
                        {getPortalDisplayLabel(portal)}
                      </option>
                    ))}
                  </select>

                  <select
                    id="tracker-work-mode-filter"
                    name="workMode"
                    value={workModeFilter}
                    onChange={(event) =>
                      setWorkModeFilter(event.target.value as TrackerWorkModeFilter)
                    }
                    aria-label="Filter sistem kerja"
                    className="min-h-[44px] cursor-pointer rounded-full border border-input-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors focus:border-crimson focus:outline-none focus:ring-2 focus:ring-crimson/20 tablet:min-h-[38px]"
                  >
                    <option value="all">Semua Sistem</option>
                    {WORK_MODES.map((wm) => (
                      <option key={wm} value={wm}>
                        {WORK_MODE_LABELS[wm]}
                      </option>
                    ))}
                  </select>

                  <select
                    id="tracker-cover-letter-filter"
                    name="coverLetter"
                    value={coverLetterFilter}
                    onChange={(event) =>
                      setCoverLetterFilter(event.target.value as TrackerCoverLetterFilter)
                    }
                    aria-label="Filter status draf surat lamaran"
                    className="min-h-[44px] cursor-pointer rounded-full border border-input-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors focus:border-crimson focus:outline-none focus:ring-2 focus:ring-crimson/20 tablet:min-h-[38px]"
                  >
                    <option value="all">Semua Surat</option>
                    <option value="with_draft">Ada Draf Surat</option>
                    <option value="without_draft">Belum Ada Draf</option>
                  </select>

                  <button
                    type="button"
                    aria-pressed={statusFilter === "rejected"}
                    onClick={() =>
                      handleStatusFilterChange(statusFilter === "rejected" ? "all" : "rejected")
                    }
                    className={cn(
                      "inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors tablet:min-h-[38px]",
                      statusFilter === "rejected"
                        ? "border-danger bg-danger-soft text-danger"
                        : "border-input-border bg-surface text-ink-secondary hover:bg-canvas hover:text-ink",
                    )}
                  >
                    <span>
                      Arsip Ditolak (<span className="tnum-strict">{statusCounts.rejected}</span>)
                    </span>
                  </button>

                  <select
                    id="tracker-sort-desktop"
                    name="sortDesktop"
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value as TrackerSortOption)}
                    aria-label="Urutkan daftar lamaran"
                    className="hidden min-h-[38px] cursor-pointer rounded-full border border-input-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors focus:border-crimson focus:outline-none focus:ring-2 focus:ring-crimson/20 tablet:block"
                  >
                    {TRACKER_SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        Urutkan: {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* View Switcher */}
                <fieldset className="order-4 inline-flex w-full rounded-full border border-hairline bg-canvas p-1 tablet:order-2 tablet:w-auto tablet:shrink-0 desktop:order-3">
                  <legend className="sr-only">Pilih tampilan pelacak</legend>
                  <button
                    type="button"
                    aria-pressed={viewMode === "kanban"}
                    onClick={() => handleViewModeChange("kanban")}
                    className={cn(
                      "inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors tablet:min-h-[32px] tablet:flex-initial",
                      viewMode === "kanban"
                        ? "bg-obsidian text-white shadow-xs"
                        : "text-ink-secondary hover:text-ink",
                    )}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Papan</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={viewMode === "list"}
                    onClick={() => handleViewModeChange("list")}
                    className={cn(
                      "inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors tablet:min-h-[32px] tablet:flex-initial",
                      viewMode === "list"
                        ? "bg-obsidian text-white shadow-xs"
                        : "text-ink-secondary hover:text-ink",
                    )}
                  >
                    <List className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Daftar</span>
                  </button>
                </fieldset>
              </div>

              {/* Stage Quick-Filter Tabs inside SmartScrollRail (Desktop/Tablet + List mode) */}
              <div
                className={cn(
                  "mt-3 min-w-0 border-t border-hairline pt-3",
                  viewMode === "kanban" ? "hidden tablet:block" : "block",
                )}
              >
                <SmartScrollRail surface="surface" ariaLabel="Filter tahap lamaran">
                  <button
                    type="button"
                    aria-pressed={statusFilter === "all"}
                    onClick={() => handleStatusFilterChange("all")}
                    className={cn(
                      "inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold whitespace-nowrap transition-colors tablet:min-h-[34px]",
                      statusFilter === "all"
                        ? "border-obsidian bg-obsidian text-white"
                        : "border-hairline bg-surface text-ink-secondary hover:bg-canvas hover:text-ink",
                    )}
                  >
                    <span>Semua</span>
                    <span
                      className={cn(
                        "tnum-strict rounded-full px-1.5 py-0.2 text-[11px]",
                        statusFilter === "all"
                          ? "bg-white/20 text-white"
                          : "bg-canvas text-ink-secondary",
                      )}
                    >
                      {stageTabTotal}
                    </span>
                  </button>

                  {TRACKER_COLUMNS.map((col) => {
                    const isActive = statusFilter === col.status;
                    const isPillDropOver =
                      dragOverTarget?.scope === "pill" &&
                      dragOverTarget.status === col.status &&
                      draggedItem?.status !== col.status;
                    const isPillEligible =
                      Boolean(draggingId) && draggedItem?.status !== col.status;

                    return (
                      <button
                        key={col.status}
                        type="button"
                        data-status-pill={col.status}
                        aria-pressed={isActive}
                        onClick={() => handleStatusFilterChange(col.status)}
                        onDragEnter={(event) => handleStageDragEnter(event, "pill", col.status)}
                        onDragOver={(event) => handleStageDragOver(event, "pill", col.status)}
                        onDragLeave={(event) => handleStageDragLeave(event, "pill", col.status)}
                        onDrop={(event) => handleStageDrop(event, col.status)}
                        className={cn(
                          "inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold whitespace-nowrap transition-all tablet:min-h-[34px]",
                          isPillDropOver
                            ? "scale-105 border-crimson bg-crimson-tint text-crimson-dark ring-2 ring-crimson/35"
                            : isPillEligible
                              ? "border-dashed border-crimson/55 bg-crimson-soft/60 text-crimson"
                              : isActive
                                ? "border-crimson bg-crimson-soft text-crimson"
                                : "border-hairline bg-surface text-ink-secondary hover:bg-canvas hover:text-ink",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn("h-2 w-2 shrink-0 rounded-full", col.dotClass)}
                        />
                        <span>{col.shortLabel}</span>
                        <span className="tnum-strict rounded-full bg-canvas px-1.5 py-0.2 text-[11px] text-ink-secondary">
                          {stageTabCounts[col.status]}
                        </span>
                      </button>
                    );
                  })}
                </SmartScrollRail>
              </div>

              {/* Active Filter Summary Strip */}
              {hasActiveFilters ? (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 text-ink-secondary">
                    <span>
                      Menampilkan{" "}
                      <strong className="tnum-strict font-bold text-ink">
                        {filteredItems.length}
                      </strong>{" "}
                      dari{" "}
                      <strong className="tnum-strict font-bold text-ink">{items.length}</strong>{" "}
                      lamaran
                    </span>

                    {searchQuery.trim() ? (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border border-crimson-border bg-crimson-soft px-3 text-[11px] font-semibold text-crimson hover:bg-crimson-tint tablet:min-h-[28px] tablet:px-2.5"
                      >
                        <span>&ldquo;{searchQuery.trim()}&rdquo;</span>
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    ) : null}

                    {portalFilter !== "all" ? (
                      <button
                        type="button"
                        onClick={() => setPortalFilter("all")}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border border-hairline bg-canvas px-3 text-[11px] font-semibold text-ink-secondary hover:bg-mist tablet:min-h-[28px] tablet:px-2.5"
                      >
                        <span>Portal: {getPortalDisplayLabel(portalFilter)}</span>
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    ) : null}

                    {workModeFilter !== "all" ? (
                      <button
                        type="button"
                        onClick={() => setWorkModeFilter("all")}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border border-hairline bg-canvas px-3 text-[11px] font-semibold text-ink-secondary hover:bg-mist tablet:min-h-[28px] tablet:px-2.5"
                      >
                        <span>Sistem: {WORK_MODE_LABELS[workModeFilter]}</span>
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    ) : null}

                    {coverLetterFilter !== "all" ? (
                      <button
                        type="button"
                        onClick={() => setCoverLetterFilter("all")}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border border-hairline bg-canvas px-3 text-[11px] font-semibold text-ink-secondary hover:bg-mist tablet:min-h-[28px] tablet:px-2.5"
                      >
                        <span>
                          {coverLetterFilter === "with_draft" ? "Ada Draf Surat" : "Belum Ada Draf"}
                        </span>
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={handleResetAllFilters}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full px-3 text-xs font-bold text-crimson hover:bg-crimson-soft tablet:min-h-[32px]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Filter</span>
                  </button>
                </div>
              ) : null}
            </div>

            {/* Filtered Empty Result */}
            {filteredItems.length === 0 ? (
              <div className="rounded-[20px] border border-hairline bg-surface px-6 py-12 text-center shadow-card">
                <p className="text-sm font-extrabold text-ink">
                  Tidak ada lamaran yang sesuai filter saat ini
                </p>
                <p className="mt-1 text-xs text-ink-secondary">
                  Coba ubah kata kunci pencarian, portal, sistem kerja, atau tahap status lainnya.
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-4 h-auto min-h-[44px] tablet:min-h-[36px]"
                  onClick={handleResetAllFilters}
                >
                  Tampilkan Semua Lamaran
                </Button>
              </div>
            ) : viewMode === "kanban" ? (
              <div className="space-y-3">
                {/* Mobile (<768px) Active-Stage Tab Selector inside SmartScrollRail */}
                <div className="tablet:hidden">
                  <SmartScrollRail
                    surface="canvas-alt"
                    ariaLabel="Pilih tahap lamaran di tampilan seluler"
                  >
                    {statusFilter !== "all" ? (
                      <button
                        type="button"
                        onClick={() => handleStatusFilterChange("all")}
                        className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1 rounded-full border border-border bg-surface px-3.5 text-xs font-bold whitespace-nowrap text-ink-secondary hover:bg-canvas"
                      >
                        <span>Semua</span>
                        <span className="tnum-strict rounded-full bg-canvas px-1.5 py-0.2 text-[11px] text-ink-secondary">
                          {stageTabTotal}
                        </span>
                      </button>
                    ) : null}

                    <div
                      role="tablist"
                      aria-label="Pilih tahap lamaran di tampilan seluler"
                      className="flex shrink-0 items-center gap-2"
                    >
                      {TRACKER_COLUMNS.map((col, colIndex) => {
                        const isTabActive =
                          statusFilter === "all"
                            ? mobileActiveStage === col.status
                            : statusFilter === col.status;
                        const stageCount = stageTabCounts[col.status];
                        const isTabDropOver =
                          dragOverTarget?.scope === "pill" &&
                          dragOverTarget.status === col.status &&
                          draggedItem?.status !== col.status;
                        const isTabEligible =
                          Boolean(draggingId) && draggedItem?.status !== col.status;

                        function handleMobileTabKeyDown(
                          event: ReactKeyboardEvent<HTMLButtonElement>,
                        ) {
                          let nextIndex: number | null = null;
                          if (event.key === "ArrowRight") {
                            nextIndex = (colIndex + 1) % TRACKER_COLUMNS.length;
                          } else if (event.key === "ArrowLeft") {
                            nextIndex =
                              (colIndex - 1 + TRACKER_COLUMNS.length) % TRACKER_COLUMNS.length;
                          } else if (event.key === "Home") {
                            nextIndex = 0;
                          } else if (event.key === "End") {
                            nextIndex = TRACKER_COLUMNS.length - 1;
                          }
                          if (nextIndex === null) {
                            return;
                          }
                          event.preventDefault();
                          const nextCol = TRACKER_COLUMNS[nextIndex];
                          if (!nextCol) {
                            return;
                          }
                          const tablist = event.currentTarget.parentElement;
                          if (statusFilter !== "all") {
                            handleStatusFilterChange(nextCol.status);
                          } else {
                            handleMobileStageChange(nextCol.status);
                          }
                          window.requestAnimationFrame(() => {
                            const targetTab = tablist?.querySelector<HTMLButtonElement>(
                              `button[role="tab"][data-mobile-stage-tab="${nextCol.status}"]`,
                            );
                            targetTab?.focus();
                          });
                        }

                        return (
                          <button
                            key={col.status}
                            type="button"
                            role="tab"
                            data-mobile-stage-tab={col.status}
                            aria-selected={isTabActive}
                            onKeyDown={handleMobileTabKeyDown}
                            onClick={() => {
                              if (statusFilter !== "all") {
                                handleStatusFilterChange(col.status);
                              } else {
                                handleMobileStageChange(col.status);
                              }
                            }}
                            onDragEnter={(event) => handleStageDragEnter(event, "pill", col.status)}
                            onDragOver={(event) => handleStageDragOver(event, "pill", col.status)}
                            onDragLeave={(event) => handleStageDragLeave(event, "pill", col.status)}
                            onDrop={(event) => handleStageDrop(event, col.status)}
                            className={cn(
                              "inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold whitespace-nowrap transition-colors",
                              isTabDropOver
                                ? "border-crimson bg-crimson-tint text-crimson-dark ring-2 ring-crimson/35"
                                : isTabEligible
                                  ? "border-dashed border-crimson/55 bg-crimson-soft/60 text-crimson"
                                  : isTabActive
                                    ? "border-obsidian bg-obsidian text-white"
                                    : "border-hairline bg-surface text-ink-secondary hover:bg-canvas",
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className={cn(
                                "h-2 w-2 shrink-0 rounded-full",
                                isTabActive && !isTabDropOver ? "bg-white" : col.dotClass,
                              )}
                            />
                            <span>{col.shortLabel}</span>
                            <span
                              className={cn(
                                "tnum-strict rounded-full px-1.5 py-0.2 text-[11px]",
                                isTabActive && !isTabDropOver
                                  ? "bg-white/20 text-white"
                                  : "bg-canvas text-ink-secondary",
                              )}
                            >
                              {stageCount}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </SmartScrollRail>
                </div>

                {/* Subtle Drag & Drop Hint Strip on Desktop */}
                {visibleColumns.length > 1 ? (
                  <div className="hidden items-center justify-between gap-3 text-[11.5px] text-ink-secondary tablet:flex">
                    <span className="inline-flex items-center gap-1.5">
                      <GripHorizontal className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                      <span>
                        Tip: Seret dan lepas kartu antar kolom (atau gunakan panah kiri/kanan pada
                        ikon grip) untuk pindah tahap.
                      </span>
                    </span>

                    <div className="flex shrink-0 items-center gap-2">
                      {draggingId && draggedItem ? (
                        <span className="rounded-full border border-crimson-border bg-crimson-soft px-2.5 py-0.5 font-bold text-crimson">
                          Memindahkan: {draggedItem.jobTitle} &middot; Esc batal
                        </span>
                      ) : null}

                      {/* Horizontal Board Scroll Controls for medium-large viewports */}
                      <div className="hidden items-center gap-1 lg:flex xl:hidden">
                        <button
                          type="button"
                          onClick={() => scrollKanbanBoardBy(-280)}
                          aria-label="Geser papan Kanban ke kiri"
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-hairline bg-surface text-ink-secondary shadow-xs hover:bg-canvas"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => scrollKanbanBoardBy(280)}
                          aria-label="Geser papan Kanban ke kanan"
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-hairline bg-surface text-ink-secondary shadow-xs hover:bg-canvas"
                        >
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : statusFilter !== "all" ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                    <span>
                      Menampilkan hanya tahap{" "}
                      <strong className="font-bold text-ink">
                        {APPLICATION_STATUS_LABELS[statusFilter]}
                      </strong>
                      .
                    </span>
                    <button
                      type="button"
                      onClick={() => handleStatusFilterChange("all")}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border border-crimson-border bg-crimson-soft px-3 text-xs font-bold text-crimson transition-colors hover:bg-crimson-tint tablet:min-h-[32px]"
                    >
                      <span>Lihat Semua Tahap</span>
                    </button>
                  </div>
                ) : null}

                {/* 5-Column Kanban Board */}
                <div
                  ref={kanbanBoardScrollRef}
                  className={cn(
                    "tracker-kanban-scroll gap-3.5 xl:gap-2.5 wide:gap-3.5",
                    draggingId && "cursor-grabbing",
                    visibleColumns.length === 1
                      ? "grid grid-cols-1"
                      : "grid grid-cols-1 tablet:grid-cols-2 tablet:items-stretch lg:flex lg:items-stretch lg:overflow-x-auto lg:pb-2 xl:grid xl:grid-cols-5 xl:items-stretch xl:overflow-visible xl:pb-0",
                  )}
                >
                  {visibleColumns.map((column) => {
                    const columnItems = itemsByStatus[column.status];
                    const hideOnMobile =
                      statusFilter === "all" && column.status !== mobileActiveStage;
                    const isColumnDropTarget =
                      dragOverTarget?.scope === "column" &&
                      dragOverTarget.status === column.status &&
                      draggedItem?.status !== column.status;
                    const isEligibleTarget =
                      Boolean(draggingId) && draggedItem?.status !== column.status;

                    return (
                      <section
                        key={column.status}
                        data-kanban-column={column.status}
                        aria-label={`Kolom ${column.label}`}
                        onDragEnter={(event) =>
                          handleStageDragEnter(event, "column", column.status)
                        }
                        onDragOver={(event) => handleStageDragOver(event, "column", column.status)}
                        onDragLeave={(event) =>
                          handleStageDragLeave(event, "column", column.status)
                        }
                        onDrop={(event) => handleStageDrop(event, column.status)}
                        className={cn(
                          "flex min-w-0 flex-col self-stretch overflow-hidden rounded-[18px] border transition-all duration-150",
                          visibleColumns.length > 1 &&
                            "tablet:min-h-[340px] lg:w-[260px] lg:min-w-[260px] lg:shrink-0 xl:w-auto xl:min-w-0",
                          hideOnMobile && "hidden tablet:flex",
                          isColumnDropTarget
                            ? column.dropHighlightClass
                            : isEligibleTarget
                              ? "border-dashed border-border-strong bg-surface/90"
                              : "border-hairline bg-surface/75",
                        )}
                      >
                        {/* 3px Color-Coded Top Accent Strip */}
                        <div
                          className={cn("h-[3px] w-full shrink-0", column.topStripClass)}
                          aria-hidden="true"
                        />

                        <div className="flex flex-1 flex-col p-3 xl:p-2.5">
                          {/* Flat Column Header */}
                          <div className="mb-3 flex items-start justify-between gap-2 px-0.5">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    "h-2.5 w-2.5 shrink-0 rounded-full",
                                    column.dotClass,
                                  )}
                                />
                                <h2 className="truncate text-xs font-extrabold text-ink">
                                  {column.label}
                                </h2>
                              </div>
                              <p className="mt-0.5 truncate pl-4.5 text-[11px] text-ink-muted">
                                {column.description}
                              </p>
                            </div>

                            {isColumnDropTarget ? (
                              <span className="shrink-0 rounded-full border border-crimson bg-crimson px-2 py-0.5 text-[10.5px] font-bold text-white">
                                Lepas &rarr;
                              </span>
                            ) : (
                              <span className="tnum-strict shrink-0 rounded-full border border-hairline bg-canvas px-2 py-0.5 text-xs font-bold text-ink-secondary">
                                {columnItems.length}
                              </span>
                            )}
                          </div>

                          {columnItems.length === 0 ? (
                            <div
                              className={cn(
                                "flex min-h-[132px] flex-1 flex-col items-center justify-center rounded-[14px] border border-dashed p-4 text-center text-xs transition-colors",
                                isColumnDropTarget
                                  ? cn(
                                      column.headerBorderClass,
                                      column.headerBgClass,
                                      "font-semibold text-ink",
                                    )
                                  : "border-border bg-canvas/60 text-ink-muted",
                              )}
                            >
                              {isColumnDropTarget ? (
                                <p className="inline-flex items-center gap-1.5 font-bold text-crimson">
                                  <span
                                    aria-hidden="true"
                                    className={cn("h-2 w-2 rounded-full", column.dotClass)}
                                  />
                                  <span>Lepas di sini &rarr; {column.shortLabel}</span>
                                </p>
                              ) : (
                                <>
                                  <p>
                                    Belum ada lamaran di tahap {column.shortLabel.toLowerCase()}.
                                  </p>
                                  {draggingId ? (
                                    <p className="mt-1 text-[11px] font-medium text-crimson">
                                      Jatuhkan kartu di kolom ini
                                    </p>
                                  ) : null}
                                </>
                              )}
                            </div>
                          ) : (
                            <div className="flex flex-1 flex-col">
                              <div
                                className={cn(
                                  visibleColumns.length === 1
                                    ? "grid grid-cols-1 gap-3 tablet:grid-cols-2 desktop:grid-cols-3"
                                    : "space-y-2.5",
                                )}
                              >
                                {columnItems.map((item) => (
                                  <TrackerCard
                                    key={item.id}
                                    item={item}
                                    mode="kanban"
                                    noteText={noteDrafts[item.id] ?? item.notes ?? ""}
                                    isStatusPending={Boolean(pendingStatusIds[item.id])}
                                    isDeletePending={Boolean(pendingDeleteIds[item.id])}
                                    isDragging={draggingId === item.id}
                                    isJustMoved={justMovedId === item.id}
                                    onDragStartCard={handleDragStartCard}
                                    onDragEndCard={handleDragEndCard}
                                    onStatusChange={(id, next, opts) =>
                                      void handleStatusChange(id, next, {
                                        showFeedback: true,
                                        highlightCard: true,
                                        viaGripKeyboard: opts?.viaGripKeyboard,
                                      })
                                    }
                                    onDeleteConfirm={(id) => void handleDeleteApplication(id)}
                                    onOpenDrawer={handleOpenDrawer}
                                    onOpenStagePicker={setStagePickerItem}
                                  />
                                ))}
                              </div>

                              {isColumnDropTarget ? (
                                <div
                                  className={cn(
                                    "mt-2.5 flex items-center justify-center gap-1.5 rounded-[14px] border-2 border-dashed px-3 py-2.5 text-center text-xs font-bold text-ink",
                                    column.headerBorderClass,
                                    column.headerBgClass,
                                  )}
                                >
                                  <span
                                    aria-hidden="true"
                                    className={cn("h-2 w-2 shrink-0 rounded-full", column.dotClass)}
                                  />
                                  <span className="truncate">Lepas ke {column.shortLabel}</span>
                                </div>
                              ) : null}
                            </div>
                          )}
                        </div>
                      </section>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* List View */
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-ink-secondary">
                  <span>
                    Menampilkan{" "}
                    <strong className="tnum-strict font-bold text-ink">
                      {filteredItems.length}
                    </strong>{" "}
                    lamaran dalam tampilan daftar.
                  </span>
                  <span className="hidden tablet:inline">
                    Klik <strong className="font-semibold text-crimson">Detail &amp; Surat</strong>{" "}
                    untuk catatan lengkap &amp; draf surat lamaran.
                  </span>
                </div>

                {filteredItems.map((item) => (
                  <TrackerCard
                    key={item.id}
                    item={item}
                    mode="list"
                    noteText={noteDrafts[item.id] ?? item.notes ?? ""}
                    isStatusPending={Boolean(pendingStatusIds[item.id])}
                    isDeletePending={Boolean(pendingDeleteIds[item.id])}
                    isJustMoved={justMovedId === item.id}
                    onStatusChange={(id, next) =>
                      void handleStatusChange(id, next, {
                        showFeedback: true,
                        highlightCard: true,
                      })
                    }
                    onDeleteConfirm={(id) => void handleDeleteApplication(id)}
                    onOpenDrawer={handleOpenDrawer}
                    onOpenStagePicker={setStagePickerItem}
                  />
                ))}
              </div>
            )}

            {/* Cursor Pagination */}
            {activeNextCursor ? (
              <div className="flex justify-center pt-2">
                <Button
                  variant="secondary"
                  size="lg"
                  disabled={isLoadingMore}
                  onClick={() => void handleLoadMore()}
                  className="min-h-[44px] w-full tablet:w-auto"
                >
                  {isLoadingMore ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Memuat Lamaran...</span>
                    </>
                  ) : statusFilter === "all" && pipelineMetrics.totalAll > items.length ? (
                    <span>
                      Muat Lebih Banyak ({items.length} dari {pipelineMetrics.totalAll} dimuat)
                    </span>
                  ) : (
                    <span>Muat Lebih Banyak</span>
                  )}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </section>

      {/* Floating Stage-Move Undo Toast */}
      {moveFeedback ? (
        <div
          role="status"
          className="fixed right-4 bottom-4 left-4 z-30 flex flex-col gap-2.5 rounded-[16px] border border-obsidian-700 bg-obsidian px-4 py-3 text-xs text-white shadow-proof tablet:left-auto tablet:max-w-md tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-3"
        >
          <div className="min-w-0">
            <p className="truncate font-bold text-white">{moveFeedback.jobTitle}</p>
            <p className="mt-0.5 text-white/75">
              Dipindahkan ke{" "}
              <strong className="font-bold text-crimson-tint">
                {APPLICATION_STATUS_LABELS[moveFeedback.toStatus]}
              </strong>
            </p>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-1.5">
            {viewMode === "kanban" &&
            statusFilter === "all" &&
            mobileActiveStage !== moveFeedback.toStatus ? (
              <button
                type="button"
                onClick={() => {
                  const targetStatus = moveFeedback.toStatus;
                  setMobileActiveStage(targetStatus);
                  setMoveFeedback(null);
                  window.clearTimeout(moveToastTimerRef.current);
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-white/20 bg-white/10 px-3 text-xs font-bold text-white transition-colors hover:bg-white/20 tablet:hidden"
              >
                <span>Lihat</span>
              </button>
            ) : null}

            {statusFilter !== "all" && statusFilter !== moveFeedback.toStatus ? (
              <button
                type="button"
                onClick={() => {
                  const targetStatus = moveFeedback.toStatus;
                  handleStatusFilterChange(targetStatus);
                  setMoveFeedback(null);
                  window.clearTimeout(moveToastTimerRef.current);
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-white/20 bg-white/10 px-3 text-xs font-bold text-white transition-colors hover:bg-white/20 tablet:min-h-[34px]"
              >
                <span>Lihat</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => {
                const target = moveFeedback;
                setMoveFeedback(null);
                window.clearTimeout(moveToastTimerRef.current);
                setMobileActiveStage(target.fromStatus);
                if (statusFilter !== "all" && statusFilter !== target.fromStatus) {
                  setStatusFilter(target.fromStatus);
                }
                void handleStatusChange(target.applicationId, target.fromStatus, {
                  highlightCard: true,
                });
              }}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border border-crimson-border/40 bg-crimson px-3 text-xs font-bold text-white transition-colors hover:bg-crimson-bright tablet:min-h-[34px]"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Urungkan</span>
            </button>

            <button
              type="button"
              onClick={() => {
                window.clearTimeout(moveToastTimerRef.current);
                setMoveFeedback(null);
              }}
              aria-label="Tutup pemberitahuan"
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white tablet:min-h-[34px] tablet:min-w-[34px]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Mobile Tactile Stage Picker BottomSheet */}
      <BottomSheet
        open={Boolean(stagePickerItem)}
        onClose={() => setStagePickerItem(null)}
        title="Pindahkan Tahap Lamaran"
        subtitle={
          stagePickerItem
            ? `${stagePickerItem.jobTitle} · ${stagePickerItem.companyName}`
            : undefined
        }
      >
        {stagePickerItem ? (
          <div className="space-y-2">
            {TRACKER_COLUMNS.map((col) => {
              const isCurrent = stagePickerItem.status === col.status;
              return (
                <button
                  key={col.status}
                  type="button"
                  disabled={Boolean(pendingStatusIds[stagePickerItem.id]) || isCurrent}
                  onClick={() => {
                    const targetId = stagePickerItem.id;
                    setStagePickerItem(null);
                    void handleStatusChange(targetId, col.status, {
                      showFeedback: true,
                      highlightCard: true,
                    });
                  }}
                  className={cn(
                    "flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-left transition-colors disabled:cursor-default",
                    isCurrent
                      ? "border-crimson bg-crimson-soft text-crimson"
                      : "border-hairline bg-surface text-ink hover:bg-canvas",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className={cn("h-3 w-3 shrink-0 rounded-full", col.dotClass)}
                    />
                    <div>
                      <p className="text-sm font-bold">{col.label}</p>
                      <p className="text-xs text-ink-muted">{col.description}</p>
                    </div>
                  </div>
                  {isCurrent ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-crimson px-2.5 py-0.5 text-[11px] font-bold text-white">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>Saat ini</span>
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </BottomSheet>

      {/* Slide-over Quick Detail, Notes & Cover Letter Drawer */}
      <TrackerDetailDrawer
        item={activeDrawerItem}
        activeTab={drawerState?.tab ?? "notes"}
        focusNotesRequestKey={drawerState?.focusNotesRequestKey}
        onTabChange={(nextTab) =>
          setDrawerState((prev) =>
            prev ? { applicationId: prev.applicationId, tab: nextTab } : null,
          )
        }
        onClose={() => {
          flushPendingNotes();
          setDrawerState(null);
        }}
        noteText={
          activeDrawerItem ? (noteDrafts[activeDrawerItem.id] ?? activeDrawerItem.notes ?? "") : ""
        }
        noteSaveState={activeDrawerItem ? (noteSaveStates[activeDrawerItem.id] ?? "idle") : "idle"}
        isStatusPending={activeDrawerItem ? Boolean(pendingStatusIds[activeDrawerItem.id]) : false}
        isDeletePending={activeDrawerItem ? Boolean(pendingDeleteIds[activeDrawerItem.id]) : false}
        hasPrev={drawerNavigation.hasPrev}
        hasNext={drawerNavigation.hasNext}
        positionLabel={drawerNavigation.positionLabel}
        onNavigate={handleDrawerNavigate}
        onStatusChange={(id, next) =>
          void handleStatusChange(id, next, { showFeedback: true, highlightCard: true })
        }
        onNotesChange={handleNotesChange}
        onNotesBlur={handleNotesBlur}
        onInsertNoteTemplate={handleInsertNoteTemplate}
        onDeleteConfirm={(id) => void handleDeleteApplication(id)}
        onCoverLetterReady={(readyJobId) => {
          setItems((prev) =>
            prev.map((entry) =>
              entry.jobId === readyJobId ? { ...entry, hasCoverLetter: true } : entry,
            ),
          );
        }}
      />
    </div>
  );
}
