import { cn } from "@/lib/cn.js";
import { tableHead, tableHeadCell, tableHeadCellEnd, tableRowHover, focusRing } from "@/lib/ui.js";
import { FaWrench } from "react-icons/fa";
import { CopyButton, KeyActions, KeyStatus, ProviderBadge } from "./StoredKeyControls.jsx";

// Both layouts take the same props, so a key offers the same actions in each.

export function StoredKeysDesktopTable({ keys, getCopyProps, getActionProps, onChangeModel }) {
  return (
    <div
      className="hidden lg:block overflow-x-auto"
      tabIndex={0}
      role="region"
      aria-label="Stored AI provider keys"
    >
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={cn(tableHeadCell, "w-12")}>
              #
            </th>
            <th className={tableHeadCell}>
              Provider
            </th>
            <th className={tableHeadCell}>
              Masked Key
            </th>
            <th className={cn(tableHeadCell, "hidden sm:table-cell")}>
              Active Model
            </th>
            <th className={tableHeadCell}>
              Status
            </th>
            <th className={tableHeadCellEnd}>
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {keys.map((k, idx) => (
              <tr
                key={`${k.provider}-${k.index}`}
                className={tableRowHover}
                style={{ contentVisibility: "auto", containIntrinsicSize: "auto 64px" }}
              >
                <td className="px-6 py-4 font-mono text-xs text-muted-foreground">
                  {idx + 1}
                </td>
                <td className="px-6 py-4">
                  <ProviderBadge storedKey={k} />
                </td>
                <td className="px-6 py-4 font-mono text-sm text-secondary-foreground max-w-[220px]">
                  <div className="flex items-center gap-2">
                    <span className="truncate">{k.snippet}</span>
                    <CopyButton {...getCopyProps(k)} />
                  </div>
                </td>
                <td className="px-6 py-4 hidden sm:table-cell">
                  <button
                    type="button"
                    onClick={() => onChangeModel(k)}
                    title="Click to change model for this provider"
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-btn-secondary hover:bg-indigo-500/15 text-muted-foreground hover:text-indigo-700 dark:hover:text-indigo-400 border border-border hover:border-indigo-500/30 font-mono transition duration-150 cursor-pointer group whitespace-nowrap",
                      focusRing
                    )}
                  >
                    <span>{k.model}</span>
                    <FaWrench className="w-2.5 h-2.5 opacity-50 group-hover:opacity-100 transition-opacity" />
                  </button>
                </td>
                <td className="px-6 py-4">
                  <KeyStatus status={k.testStatus} />
                </td>
                <td className="px-6 py-4">
                  <div className="flex gap-2 justify-end">
                    <KeyActions {...getActionProps(k)} />
                  </div>
                </td>
              </tr>
          ))}
        </tbody>
    </table>
  </div>
  );
}

export function StoredKeysCards({ keys, getCopyProps, getActionProps, onChangeModel }) {
  return (
    <div className="lg:hidden divide-y divide-border">
      {keys.map((k) => (
          <div
            key={`mobile-${k.provider}-${k.index}`}
            style={{ contentVisibility: "auto", containIntrinsicSize: "auto 190px" }}
            className="p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <ProviderBadge storedKey={k} />
              <KeyStatus status={k.testStatus} />
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-input px-3 py-1.5">
              <span className="font-mono text-xs sm:text-sm text-secondary-foreground truncate">
                {k.snippet}
              </span>
              <CopyButton {...getCopyProps(k)} />
            </div>

            <button
              type="button"
              onClick={() => onChangeModel(k)}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-btn-secondary px-3.5 py-2.5 min-h-11 text-xs font-semibold text-secondary-foreground hover:border-indigo-500/30 hover:text-indigo-700 dark:hover:text-indigo-300 transition cursor-pointer",
                focusRing
              )}
            >
              <span className="text-muted-foreground font-medium">Active Model</span>
              <span className="inline-flex items-center gap-1.5 font-mono truncate">
                <span className="truncate">{k.model}</span>
                <FaWrench className="w-3 h-3 shrink-0 opacity-70" aria-hidden="true" />
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <KeyActions {...getActionProps(k)} />
            </div>
          </div>
      ))}
    </div>
  );
}
