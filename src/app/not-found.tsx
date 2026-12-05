import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";

export default function NotFound() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center px-6 text-center">
      <p className="text-sm text-muted-foreground">404</p>
      <h1 className="mt-2 font-heading text-3xl tracking-tight">That page isn&apos;t on the chart</h1>
      <Link href="/" className={cn(buttonVariants(), "mt-6")}>
        Back to Harbor
      </Link>
    </div>
  );
}
