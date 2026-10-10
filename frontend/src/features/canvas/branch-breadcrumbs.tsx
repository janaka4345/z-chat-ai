import { ChevronRightIcon } from "lucide-react";

import { buildBreadcrumbPath } from "#/features/canvas/lib/branch-path.ts";
import type { BranchSummary } from "#/lib/api-client.ts";
import { cn } from "#/lib/utils.ts";

export type BranchBreadcrumbsProps = {
  branches: readonly BranchSummary[];
  activeBranchId?: number;
  onSelectBranch: (branchId: number) => void;
  className?: string;
};

export function BranchBreadcrumbs({
  branches,
  activeBranchId,
  onSelectBranch,
  className,
}: BranchBreadcrumbsProps) {
  const segments = buildBreadcrumbPath(branches, activeBranchId);

  if (segments.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label="Branch path"
      className={cn("flex min-h-0 flex-nowrap items-center gap-1", className)}
    >
      {segments.map((segment, index) => {
        const isActive = segment.id === activeBranchId;
        return (
          <span key={segment.id} className="inline-flex items-center gap-1">
            {index > 0 ? (
              <ChevronRightIcon
                className="size-3 shrink-0 text-[#5C6B7A]"
                aria-hidden
              />
            ) : null}
            <button
              type="button"
              className={cn(
                "rounded px-1 py-0 text-[11px] font-semibold leading-none tracking-[0.06em] uppercase",
                isActive
                  ? "text-[#0D9488]"
                  : "text-[#5C6B7A] hover:text-[#0F1419]",
              )}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onSelectBranch(segment.id)}
            >
              {segment.label}
            </button>
          </span>
        );
      })}
    </nav>
  );
}
