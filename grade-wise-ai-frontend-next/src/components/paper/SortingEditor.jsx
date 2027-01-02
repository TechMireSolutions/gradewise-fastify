"use client";

import { cn } from "@/lib/cn.js";
import { examTextSmall, focusRing } from "@/lib/ui.js";
import { isRTLLanguage } from "@/utils/translations.js";
import { AddRowButton, RemoveRowButton } from "./PaperRowButtons.jsx";
import RowInput from "./RowInput.jsx";
import { getItemPlaces } from "./paperModalHelpers.js";

const MAX_GROUPS = 5;
const MAX_ITEMS = 12;

const replaceAt = (list, place, value) => list.map((old, index) => (index === place ? value : old));
const removeAt = (list, place) => list.filter((_, index) => index !== place);

/** The groups of a sorting question, and its items with the group that each belongs to. */
export default function SortingEditor({ question, language = "en", onChange, t }) {
  const { leftItems: items, rightItems: groups } = question;
  const places = getItemPlaces(question);
  const isRtl = isRTLLanguage(language);

  const commit = ({ items: nextItems = items, groups: nextGroups = groups, places: nextPlaces = places }) =>
    onChange({ leftItems: nextItems, rightItems: nextGroups, correctAnswer: JSON.stringify(nextPlaces) });

  /** Items of a removed group move to the first one. */
  const removeGroup = (place) =>
    commit({
      groups: removeAt(groups, place),
      places: places.map((old) => (old === place ? 0 : old > place ? old - 1 : old)),
    });

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className="space-y-2 border-t border-border/50 pt-2">
      <p className="text-xs font-semibold text-muted-foreground">{t("groups")}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {groups.map((group, index) => (
          <div key={index} className="flex items-center gap-2">
            <RowInput
              label={`${t("group")} ${index + 1}`}
              value={group}
              onChange={(value) => commit({ groups: replaceAt(groups, index, value) })}
              isRtl={isRtl}
            />
            {groups.length > 2 && (
              <RemoveRowButton label={`${t("removeGroup")} ${index + 1}`} title={t("removeGroup")} onClick={() => removeGroup(index)} />
            )}
          </div>
        ))}
      </div>
      {groups.length < MAX_GROUPS && <AddRowButton onClick={() => commit({ groups: [...groups, ""] })}>{t("addGroup")}</AddRowButton>}

      <p className="pt-2 text-xs font-semibold text-muted-foreground">{t("itemsToSort")}</p>
      {items.map((item, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-input p-2.5 sm:flex-nowrap">
          <RowInput
            label={`${t("item")} ${index + 1}`}
            value={item}
            onChange={(value) => commit({ items: replaceAt(items, index, value) })}
            isRtl={isRtl}
          />
          <select
            value={places[index]}
            onChange={(event) => commit({ places: replaceAt(places, index, Number(event.target.value)) })}
            aria-label={`${t("groupOfItem")} ${index + 1}`}
            className={cn(
              "order-last w-full min-w-0 rounded-lg border border-border bg-card px-2 py-2 min-h-11 text-base text-foreground focus:border-primary focus:outline-hidden sm:order-none sm:min-h-10 sm:w-48 sm:text-sm",
              focusRing,
              examTextSmall
            )}
          >
            {groups.map((group, place) => (
              <option key={place} value={place}>
                {group.trim() || `${t("group")} ${place + 1}`}
              </option>
            ))}
          </select>
          {items.length > 2 && (
            <RemoveRowButton
              label={`${t("removeItem")} ${index + 1}`}
              title={t("removeItem")}
              onClick={() => commit({ items: removeAt(items, index), places: removeAt(places, index) })}
            />
          )}
        </div>
      ))}
      {items.length < MAX_ITEMS && (
        <AddRowButton onClick={() => commit({ items: [...items, ""], places: [...places, 0] })}>{t("addItem")}</AddRowButton>
      )}
    </div>
  );
}
