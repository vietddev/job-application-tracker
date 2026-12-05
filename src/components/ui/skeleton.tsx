import * as React from "react"
import { cn } from "cn"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        "animate-pulse rounded-md bg-foreground/10 motion-reduce:animate-none",
        className,
      )}
      {...props}
      aria-hidden="true"
    />
  )
}

function LoadingRegion({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div role="status" aria-busy="true" aria-live="polite">
      <p className="sr-only">{label}</p>
      <div aria-hidden="true" className={className}>
        {children}
      </div>
    </div>
  )
}

export { Skeleton, LoadingRegion }
