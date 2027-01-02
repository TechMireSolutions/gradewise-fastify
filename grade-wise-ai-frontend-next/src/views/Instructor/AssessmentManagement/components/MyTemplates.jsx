import { useState } from "react";
import toast from "react-hot-toast";
import { FiEdit2, FiTrash2 } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { btnSm, focusRing } from "@/lib/ui.js";
import { Modal } from "@/components/ui/index.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import useMyTemplates from "../hooks/useMyTemplates.js";
import { getTypeMeta } from "../utils/questionBlockTypes.js";
import TemplateCard from "./TemplateCard.jsx";
import TemplateNameDialog from "./TemplateNameDialog.jsx";

const ICON_BUTTON =
  "flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50";

/** A wider screen scrolls the list instead. On a phone that would catch the thumb. */
const SHOWN_ON_PHONE = 4;

const describeTypes = (blocks) => [...new Set(blocks.map((block) => getTypeMeta(block.questionType).shortLabel))].join(", ");

/** The instructor's own templates, to apply, rename and delete. */
export default function MyTemplates({ activeId, onApply, disabled }) {
  const { templates, hasFailed, reload, rename, remove } = useMyTemplates();
  const [dialog, setDialog] = useState({ type: null, template: null });
  const [isAllShown, setIsAllShown] = useState(false);
  const close = () => setDialog((prev) => ({ ...prev, type: null }));

  const handleDelete = async () => {
    try {
      await remove(dialog.template.id);
      toast.success(`Template “${dialog.template.name}” deleted.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (hasFailed) {
    return (
      <p role="alert" className="flex flex-wrap items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-400">
        Your own templates could not be loaded.
        <button type="button" onClick={() => reload()} className={cn(btnSm.secondary, focusRing)}>
          Try again
        </button>
      </p>
    );
  }
  if (templates.length === 0) {
    return (
      <p className="text-xs text-muted-foreground text-pretty">
        To make your own, fill in the form and choose “Save as template” at the bottom.
      </p>
    );
  }

  return (
    <section aria-labelledby="my-templates-title" className="space-y-3">
      <h3 id="my-templates-title" className="text-sm font-semibold text-foreground">
        My templates
      </h3>
      <ul className="-m-1 grid grid-cols-1 gap-3 p-1 @sm:max-h-80 @sm:grid-cols-2 @sm:overflow-y-auto @sm:overscroll-contain @lg:grid-cols-3">
        {templates.map((template, index) => {
          const { id, name, content } = template;
          return (
            <li key={id} className={cn(!isAllShown && index >= SHOWN_ON_PHONE && "@max-sm:hidden")}>
              <TemplateCard
                label={name}
                description={describeTypes(content.questionBlocks)}
                blocks={content.questionBlocks}
                maxAttempts={content.maxAttempts}
                isActive={activeId === `own-${id}`}
                onApply={() =>
                  onApply({
                    id: `own-${id}`,
                    label: name,
                    prompt: content.prompt ?? "",
                    maxAttempts: content.maxAttempts,
                    blocks: content.questionBlocks,
                    passages: content.passages,
                  })
                }
                disabled={disabled}
              >
                <span className="flex shrink-0 flex-col p-1">
                  <button type="button" aria-label={`Rename template ${name}`} onClick={() => setDialog({ type: "rename", template })} disabled={disabled} className={cn(ICON_BUTTON, focusRing)}>
                    <FiEdit2 aria-hidden="true" />
                  </button>
                  <button type="button" aria-label={`Delete template ${name}`} onClick={() => setDialog({ type: "delete", template })} disabled={disabled} className={cn(ICON_BUTTON, focusRing)}>
                    <FiTrash2 aria-hidden="true" />
                  </button>
                </span>
              </TemplateCard>
            </li>
          );
        })}
      </ul>
      {!isAllShown && templates.length > SHOWN_ON_PHONE && (
        <button type="button" onClick={() => setIsAllShown(true)} className={cn(btnSm.secondary, "w-full @sm:hidden", focusRing)}>
          Show all {templates.length}
        </button>
      )}

      <TemplateNameDialog
        isOpen={dialog.type === "rename"}
        title="Rename template"
        initialName={dialog.template?.name}
        submitLabel="Rename"
        onSubmit={(name) => rename(dialog.template.id, name)}
        onClose={close}
      />
      <Modal
        isOpen={dialog.type === "delete"}
        onClose={close}
        type="warning"
        title="Delete this template?"
        message={`“${dialog.template?.name}” will be deleted. Assessments made from it are not affected.`}
        confirmText="Delete template"
        onConfirm={handleDelete}
      />
    </section>
  );
}
