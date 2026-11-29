declare module 'xlsx' {
  interface Workbook {
    SheetNames: string[];
    Sheets: Record<string, WorkSheet>;
  }
  interface WorkSheet {
    [cellAddress: string]: unknown;
  }
  function read(data: any, options?: { type: 'buffer' }): Workbook;
  namespace utils {
    function sheet_to_csv(worksheet: WorkSheet): string;
  }
  const XLSX: { read: typeof read; utils: typeof utils };
  export = XLSX;
}
