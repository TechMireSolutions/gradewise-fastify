interface FlowOptions {
  columns?: number;
  gap?: number;
  /** The first column is on the right. */
  rtl?: boolean;
  divider?: boolean;
}

/**
 * Tracks where the next block of a paper goes. Blocks fill a column from top to
 * bottom, then the next column, then the next page. `doc.y` is the current height.
 */
export class PageFlow {
  private columns = 1;
  private gap = 0;
  private rtl = false;
  private divider = false;
  private column = 0;
  /** Where the columns of this page start: below the header on the first page. */
  private top: number;
  private lowest = 0;

  constructor(private readonly doc: PDFKit.PDFDocument) {
    this.top = doc.page.margins.top;
  }

  private get pageLeft(): number {
    return this.doc.page.margins.left;
  }

  private get pageWidth(): number {
    const { width, margins } = this.doc.page;
    return width - margins.left - margins.right;
  }

  private get bottom(): number {
    return this.doc.page.height - this.doc.page.margins.bottom;
  }

  /** Width of the current column. */
  get width(): number {
    return (this.pageWidth - this.gap * (this.columns - 1)) / this.columns;
  }

  /** Left edge of the current column. */
  get left(): number {
    const position = this.rtl ? this.columns - 1 - this.column : this.column;
    return this.pageLeft + position * (this.width + this.gap);
  }

  /** Lays out what follows in columns, starting at the current height. */
  startColumns({ columns = 1, gap = 20, rtl = false, divider = false }: FlowOptions): void {
    this.columns = columns;
    this.gap = columns > 1 ? gap : 0;
    this.rtl = rtl;
    this.divider = divider && columns > 1;
    this.column = 0;
    this.top = this.doc.y;
    this.lowest = this.top;
  }

  private get isAtTop(): boolean {
    return this.doc.y <= this.top + 0.5;
  }

  /** Moves to the top of the next column, or of a new page after the last one. */
  nextColumn(): void {
    if (this.column + 1 >= this.columns) {
      this.nextPage();
      return;
    }
    this.lowest = Math.max(this.lowest, this.doc.y);
    this.column += 1;
    this.doc.y = this.top;
  }

  nextPage(): void {
    this.finishPage();
    this.doc.addPage();
    this.top = this.doc.page.margins.top;
    this.lowest = this.top;
    this.column = 0;
    this.doc.y = this.top;
  }

  /** Begins the next section where the instructor asked for it. */
  startSection(start: "continue" | "column" | "page"): void {
    if (this.isAtTop && this.column === 0) return;
    if (start === "page") this.nextPage();
    else if (start === "column" && this.columns > 1 && !this.isAtTop) this.nextColumn();
  }

  /**
   * Moves on until `height` fits. Something taller than a whole column starts at
   * the top of a page and is split there line by line.
   */
  ensure(height: number): void {
    while (this.doc.y + height > this.bottom + 0.5) {
      const isFullColumn = this.top <= this.doc.page.margins.top + 0.5;
      if (this.isAtTop && isFullColumn) return;
      this.nextColumn();
    }
  }

  /** Draws the line between the columns of the page. Call once after the last block. */
  finishPage(): void {
    if (!this.divider || this.column === 0) return;
    const { doc } = this;
    const bottom = Math.max(this.lowest, doc.y);
    const x = this.pageLeft + this.width + this.gap / 2;
    doc.save().lineWidth(0.4).strokeColor("#999999");
    doc.moveTo(x, this.top).lineTo(x, bottom).stroke();
    doc.restore();
  }
}
