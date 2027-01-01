import { z } from "zod";

export const PERIODS = ["all", "30d", "90d", "365d"] as const;
export type Period = (typeof PERIODS)[number];

/** Whose exams to count: everything, private work, that of one private teacher, or an institute's. */
const SourceSchema = z.string().regex(/^(all|private|(teacher|institute)-[1-9]\d{0,8})$/, "Unknown source");

export const ReportQuerySchema = z.object({ source: SourceSchema.default("all") });

export const AnalyticsQuerySchema = ReportQuerySchema.extend({ period: z.enum(PERIODS).default("all") });
export type AnalyticsQuery = z.infer<typeof AnalyticsQuerySchema>;

export const InstituteAnalyticsQuerySchema = z.object({
  period: z.enum(PERIODS).default("all"),
  classId: z.coerce.number().int().positive().optional(),
});
export type InstituteAnalyticsQuery = z.infer<typeof InstituteAnalyticsQuerySchema>;
