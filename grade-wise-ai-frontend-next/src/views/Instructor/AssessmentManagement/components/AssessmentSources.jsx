"use client";

import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { btnSm, focusRing, link as linkStyle } from "@/lib/ui.js";
import { Button, StatusBadge } from "@/components/ui/index.js";
import { useSourceActions, useSources } from "@/hooks/useSources.js";
import { detectUrdu } from "@/utils/translations.js";
import { describeKind, describeStatus, matchSources } from "../utils/sources.js";

const NOT_STORED = "This link is read when questions are written. Open the assessment for editing and save it once to see its text here.";

function SourceRow({ assessmentId, url, source, canEdit, actions }) {
  const status = source && describeStatus(source);
  const note = source ? source.message : canEdit ? NOT_STORED : null;
  return (
    <li className="space-y-3 rounded-lg border border-border bg-input p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-60">
          {source?.name && (
            <p dir="auto" lang={detectUrdu(source.name)} className="break-words font-medium text-foreground">
              {source.name}
            </p>
          )}
          <a href={url} target="_blank" rel="noopener noreferrer" className={cn(linkStyle, focusRing, "rounded text-sm break-all")}>
            {url}
          </a>
          {source && <p className="text-sm text-muted-foreground">{describeKind(source)}</p>}
        </div>
        {status && <StatusBadge variant={status.variant}>{status.label}</StatusBadge>}
      </div>
      {note && <p className="text-sm text-secondary-foreground text-pretty">{note}</p>}
      {source && canEdit && (source.status === "ready" || source.can_read_again) && (
        <div className="flex flex-wrap gap-2">
          {source.status === "ready" && (
            <Link href={`/instructor/assessments/${assessmentId}/sources/${source.id}`} className={cn(btnSm.secondary, focusRing)}>
              Review text
            </Link>
          )}
          {source.can_read_again && (
            <Button type="button" variant="secondary" size="sm" disabled={actions.isBusy} onClick={() => actions.readAgain(source.id)}>
              Read again
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

/** The links of an assessment and what was read from them. Only those who may edit it see the second part. */
export default function AssessmentSources({ assessment }) {
  const { id, external_links: links, can_edit: canEdit } = assessment;
  const hasLinks = links?.length > 0;
  const { data: sources, isError } = useSources(id, { enabled: hasLinks && canEdit });
  const actions = useSourceActions(id);
  if (!hasLinks) return null;
  const isLoading = canEdit && !sources && !isError;

  return (
    <section aria-labelledby="sources-heading">
      <div className="mb-4">
        <h2 id="sources-heading" className="text-lg font-semibold text-foreground">Sources</h2>
        {canEdit && (
          <p className="text-sm text-muted-foreground text-pretty">
            Menus, adverts and other text that is not part of the lesson are left out. Look at the text before students start.
          </p>
        )}
      </div>
      {isError && (
        <p role="alert" className="mb-3 text-sm text-amber-700 dark:text-amber-400">
          What was read from these links could not be loaded. Reload the page to try again.
        </p>
      )}
      <ul className="space-y-3" aria-busy={isLoading}>
        {matchSources(links, sources ?? []).map(({ url, source }) => (
          <SourceRow key={url} assessmentId={id} url={url} source={source} canEdit={canEdit && Boolean(sources)} actions={actions} />
        ))}
      </ul>
    </section>
  );
}
