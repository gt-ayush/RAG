declare module 'mammoth' {
  function extractRawText(options: {
    buffer: Buffer;
  }): Promise<{
    value: string;
    messages: Array<{ type: string; message: string }>;
  }>;
  const mammoth: { extractRawText: typeof extractRawText };
  export default mammoth;
}
