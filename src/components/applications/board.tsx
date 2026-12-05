"use client";

import { useRef, useState, type RefObject } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { ExternalLink } from "lucide-react";
import { MatchBadge } from "@/components/applications/match-badge";
import { formatDate, formatSalary } from "@/lib/format";
import { STAGE_META } from "@/lib/stages";
import { STAGES, type ApplicationDTO, type Stage } from "@/lib/types";
import { cn } from "cn";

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
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );
  const active = applications.find((application) => application.id === activeId) ?? null;

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const overStage = event.over?.data.current?.stage as Stage | undefined;
    if (!overStage || !STAGES.includes(overStage)) return;
    const current = applications.find((application) => application.id === String(event.active.id));
    if (!current || current.stage === overStage) return;
    onMove(current.id, overStage);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={(event: DragStartEvent) => {
        dragged.current = true;
        setActiveId(String(event.active.id));
      }}
      onDragCancel={() => {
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
      <div className="flex snap-x gap-3 overflow-x-auto pb-4 xl:grid xl:grid-cols-5 xl:overflow-visible">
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
      <DragOverlay>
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

  return (
    <div
      ref={(node) => {
        setDragRef(node);
        setDropRef(node);
      }}
      className={cn(isDragging && "opacity-40")}
      {...listeners}
      {...attributes}
    >
      <CardBody
        application={application}
        onEdit={(item) => {
          if (ignoreClick.current) return;
          onEdit(item);
        }}
      />
    </div>
  );
}

function CardBody({
  application,
  onEdit,
  overlay = false,
}: {
  application: ApplicationDTO;
  onEdit?: (application: ApplicationDTO) => void;
  overlay?: boolean;
}) {
  return (
    <article
      className={cn(
        "rounded-lg bg-card p-3 text-left shadow-sm ring-1 ring-foreground/10",
        overlay && "w-[16.5rem] rotate-1 shadow-lg",
        onEdit && "cursor-pointer active:cursor-grabbing",
      )}
      onClick={() => onEdit?.(application)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onEdit?.(application);
        }
      }}
      role={onEdit ? "button" : undefined}
      tabIndex={onEdit ? 0 : undefined}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold leading-5">{application.company}</h3>
            <MatchBadge score={application.matchScore} />
          </div>
          <p className="text-sm text-muted-foreground">{application.role}</p>
        </div>
        {application.jobUrl && (
          <a
            href={application.jobUrl}
            target="_blank"
            rel="noreferrer"
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={`Open listing for ${application.role} at ${application.company}`}
            onClick={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <ExternalLink className="size-3.5" />
          </a>
        )}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{formatDate(application.dateApplied)}</p>
      <p className="mt-1 text-xs font-medium">
        {formatSalary(application.salaryMin, application.salaryMax, application.salaryPeriod)}
      </p>
    </article>
  );
}
