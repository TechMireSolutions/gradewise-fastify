/** Changes the order of a question's lists in every language at once. */
import { isRecord } from "../../ai/parse-json.js";
import type { RawQuestion } from "./raw-question.js";

/** `order` holds the old places in their new order. A list of another length stays as it is. */
export function reorderLists(question: RawQuestion, fields: readonly string[], order: readonly number[]): RawQuestion {
  const reorder = (own: RawQuestion): RawQuestion => ({
    ...own,
    ...Object.fromEntries(
      fields.flatMap((field) => {
        const list = own[field];
        return Array.isArray(list) && list.length === order.length ? [[field, order.map((index) => list[index] as unknown)]] : [];
      })
    ),
  });
  const { translations } = question;
  return {
    ...reorder(question),
    ...(isRecord(translations) && {
      translations: Object.fromEntries(
        Object.entries(translations).map(([code, own]) => [code, isRecord(own) ? reorder(own) : own])
      ),
    }),
  };
}
