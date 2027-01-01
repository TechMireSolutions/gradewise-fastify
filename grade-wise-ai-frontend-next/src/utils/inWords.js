/** `inWords(1, "hour")` is "1 hour", `inWords(7, "day")` is "7 days". */
export const inWords = (count, unit) => `${count} ${unit}${count === 1 ? "" : "s"}`;
