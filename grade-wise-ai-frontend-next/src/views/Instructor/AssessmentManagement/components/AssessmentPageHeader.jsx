/** Title block for the create and edit pages, with the page's buttons on the right. */
export default function AssessmentPageHeader({ title, description, children }) {
  return (
    <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-2">
          Instructor Portal
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight mb-2 text-balance">
          {title}
        </h1>
        <p className="text-muted-foreground leading-relaxed text-pretty">{description}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">{children}</div>
    </div>
  );
}
