"use client";

import { useRef, useState, type RefObject } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardCode,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { ExternalLink } from "lucide-react";
import { MatchBadge } from "@/components/applications/match-badge";
import { formatDate, formatSalary } from "@/lib/format";
import { STAGE_META } from "@/lib/stages";
import { STAGES, type ApplicationDTO, type Stage } from "@/lib/types";
import { cn } from "cn";

/** Mouse and touch use the pointer; keyboard drags have no pointer, so fall back to overlap. */
const collisionDetection: CollisionDetection = (args) => {
  const byPointer = pointerWithin(args);
  return byPointer.length > 0 ? byPointer : rectIntersection(args);
};

/** Left and right arrows jump a whole column while a card is picked up with the keyboard. */
const columnCoordinates: KeyboardCoordinateGetter = (event, { currentCoordinates, context }) => {
  const step = event.code === KeyboardCode.Right ? 1 : event.code === KeyboardCode.Left ? -1 : 0;
  if (step === 0 || !context.collisionRect) return undefined;
  event.preventDefault();
  const columns = STAGES.map((stage) => context.droppableRects.get(stage)).filter(
    (rect): rect is NonNullable<typeof rect> => Boolean(rect),
  );
  if (columns.length === 0) return undefined;
  const centre = context.collisionRect.left + context.collisionRect.width / 2;
  const currentIndex = Math.max(
    0,
    columns.findIndex((rect) => centre >= rect.left && centre <= rect.left + rect.width),
  );
  const target = columns[Math.min(columns.length - 1, Math.max(0, currentIndex + step))];
  return {
    x: currentCoordinates.x + (target.left + target.width / 2 - centre),
    y: currentCoordinates.y,
  };
};

function stageOf(data: unknown) {
  const stage = (data as { stage?: Stage } | undefined)?.stage;
  return stage && STAGES.includes(stage) ? STAGE_META[stage].label : null;
}

export function Board({
  applications,
  onEdit,
  onMove,
}: {
  applications: ApplicationDTO[];
  onEdit: (application: ApplicationDTO) => void;
  onMove: (id: string, stage: Stage) => void;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const dragged = useRef(false);
  const board = useRef<HTMLDivElement>(null);
  const keyboardStartLeft = useRef(0);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: columnCoordinates,
      // Space picks a card up; Enter is left for opening it.
      keyboardCodes: {
        start: [KeyboardCode.Space],
        cancel: [KeyboardCode.Esc],
        end: [KeyboardCode.Space, KeyboardCode.Enter],
      },
    }),
  );
  const active = applications.find((application) => application.id === activeId) ?? null;
  const nameOf = (id: string | number) => {
    const item = applications.find((application) => application.id === String(id));
    return item ? `${item.role} at ${item.company}` : "Card";
  };
  const announcements: Announcements = {
    onDragStart: ({ active: card }) => `Picked up ${nameOf(card.id)}. Use left and right arrows to change stage.`,
    onDragOver: ({ active: card, over }) =>
      over ? `${nameOf(card.id)} is over ${stageOf(over.data.current) ?? "a column"}.` : `${nameOf(card.id)} is not over a stage.`,
    onDragEnd: ({ active: card, over }) =>
      over ? `${nameOf(card.id)} moved to ${stageOf(over.data.current) ?? "a column"}.` : `${nameOf(card.id)} was dropped back.`,
    onDragCancel: ({ active: card }) => `Moving ${nameOf(card.id)} was cancelled.`,
  };

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const overStage = event.over?.data.current?.stage as Stage | undefined;
    if (!overStage || !STAGES.includes(overStage)) return;
    const current = applications.find((application) => application.id === String(event.active.id));
    if (!current || current.stage === overStage) return;
    onMove(current.id, overStage);
    if (event.activatorEvent instanceof KeyboardEvent) {
      // The new column is sorted by date. Keep focus in view even if the moved
      // card is now hundreds of rows away from the keyboard user's position.
      const top = event.active.rect.current.initial?.top ?? 0;
      requestAnimationFrame(() => {
        const column = board.current?.querySelector<HTMLElement>(`[data-stage="${overStage}"]`);
        if (!column) return;
        let target = column;
        let distance = Infinity;
        for (const card of column.querySelectorAll<HTMLElement>("[data-card-id]")) {
          const rect = card.getBoundingClientRect();
          if (rect.top < 0 || rect.bottom > window.innerHeight) continue;
          if (card.dataset.cardId === current.id) {
            target = card;
            break;
          }
          if (Math.abs(rect.top - top) < distance) {
            target = card;
            distance = Math.abs(rect.top - top);
          }
        }
        target.focus({ preventScroll: true });
      });
    }
  }

  return (
    <DndContext
      sensors={sensors}
      autoScroll={{ canScroll: (element) => element === board.current }}
      collisionDetection={collisionDetection}
      accessibility={{
        restoreFocus: false,
        announcements,
        screenReaderInstructions: {
          draggable:
            "Press Enter to open this application. Press Space to pick it up, the left and right arrows to move it between stages, Space again to drop, or Escape to cancel.",
        },
      }}
      onDragStart={(event: DragStartEvent) => {
        dragged.current = true;
        if (event.activatorEvent instanceof KeyboardEvent) {
          keyboardStartLeft.current = board.current?.scrollLeft ?? 0;
        }
        setActiveId(String(event.active.id));
      }}
      onDragCancel={({ activatorEvent }) => {
        if (activatorEvent instanceof KeyboardEvent) {
          board.current?.scrollTo({ left: keyboardStartLeft.current, behavior: "instant" });
        }
        setActiveId(null);
        window.setTimeout(() => {
          dragged.current = false;
        }, 0);
      }}
      onDragEnd={(event) => {
        handleDragEnd(event);
        window.setTimeout(() => {
          dragged.current = false;
        }, 0);
      }}
    >
      <div ref={board} className="flex snap-x gap-3 overflow-x-auto pb-4 [overflow-anchor:none] xl:grid xl:grid-cols-5 xl:overflow-visible">
        {STAGES.map((stage) => (
          <Column
            key={stage}
            stage={stage}
            applications={applications.filter((application) => application.stage === stage)}
            onEdit={onEdit}
            ignoreClick={dragged}
          />
        ))}
      </div>
      {/* The default drop animation scrolls the relocated card into view. */}
      <DragOverlay dropAnimation={null}>
        {active ? <CardBody application={active} overlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}

function Column({
  stage,
  applications,
  onEdit,
  ignoreClick,
}: {
  stage: Stage;
  applications: ApplicationDTO[];
  onEdit: (application: ApplicationDTO) => void;
  ignoreClick: RefObject<boolean>;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage, data: { stage } });
  const meta = STAGE_META[stage];

  return (
    <section
      ref={setNodeRef}
      data-stage={stage}
      tabIndex={-1}
      aria-label={meta.label}
      className={cn(
        "flex w-64 shrink-0 snap-start flex-col rounded-xl p-2 ring-1 ring-foreground/10 xl:w-auto",
        meta.column,
        isOver && "ring-2 ring-primary",
      )}
    >
      <header className="flex items-center justify-between px-1.5 py-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <span className={cn("size-2 rounded-full", meta.dot)} />
            {meta.label}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{meta.hint}</p>
        </div>
        <span className="rounded-full bg-card px-2 py-0.5 text-xs font-medium tabular-nums ring-1 ring-foreground/10">
          {applications.length}
        </span>
      </header>
      <div className="flex min-h-40 flex-1 flex-col gap-2">
        {applications.length === 0 && (
          <p className="px-2 py-6 text-center text-xs text-muted-foreground">Drop a role here</p>
        )}
        {applications.map((application) => (
          <Card key={application.id} application={application} onEdit={onEdit} ignoreClick={ignoreClick} />
        ))}
      </div>
    </section>
  );
}

function Card({
  application,
  onEdit,
  ignoreClick,
}: {
  application: ApplicationDTO;
  onEdit: (application: ApplicationDTO) => void;
  ignoreClick: RefObject<boolean>;
}) {
  const { attributes, listeners, setNodeRef: setDragRef, isDragging } = useDraggable({
    id: application.id,
    data: { stage: application.stage },
  });
  const { setNodeRef: setDropRef } = useDroppable({
    id: `drop-${application.id}`,
    data: { stage: application.stage },
  });

  const open = () => {
    if (ignoreClick.current) return;
    onEdit(application);
  };

  // Keep the listing link outside the drag target and its keyboard handlers.
  return (
    <div className="relative">
      <div
        ref={(node) => {
          setDragRef(node);
          setDropRef(node);
        }}
        className={cn(
          "rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring",
          "cursor-pointer active:cursor-grabbing",
          isDragging && "opacity-40",
        )}
        {...attributes}
        {...listeners}
        data-card-id={application.id}
        aria-label={`${application.role} at ${application.company}, ${STAGE_META[application.stage].label}`}
        onClick={open}
        onKeyDown={(event) => {
          listeners?.onKeyDown?.(event);
          if (event.key === "Enter" && !event.defaultPrevented) {
            event.preventDefault();
            open();
          }
        }}
      >
        <CardBody application={application} />
      </div>
      {application.jobUrl && (
        <a
          href={application.jobUrl}
          target="_blank"
          rel="noreferrer"
          className="absolute right-1 top-1 rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={`Open listing for ${application.role} at ${application.company}`}
        >
          <ExternalLink className="size-4" />
        </a>
      )}
    </div>
  );
}

function CardBody({
  application,
  overlay = false,
}: {
  application: ApplicationDTO;
  overlay?: boolean;
}) {
  return (
    <article
      className={cn(
        "rounded-lg bg-card p-3 text-left shadow-sm ring-1 ring-foreground/10",
        overlay && "w-[16.5rem] rotate-1 shadow-lg",
      )}
    >
      <div className={cn("flex items-start gap-2 wrap-anywhere", application.jobUrl && "pr-7")}>
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold leading-5">{application.company}</h3>
            <MatchBadge score={application.matchScore} />
          </div>
          <p className="text-sm text-muted-foreground">{application.role}</p>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {application.dateApplied || application.stage !== "WISHLIST" ? formatDate(application.dateApplied) : "Not applied yet"}
      </p>
      <p className="mt-1 text-xs font-medium">
        {formatSalary(application.salaryMin, application.salaryMax, application.salaryPeriod)}
      </p>
    </article>
  );
}
