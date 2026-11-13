/**
 * Every successful answer from the server looks like { success: true, data: ... }.
 * This takes the "data" part and checks its shape with a Zod schema, so a surprise from the
 * server becomes one clear error here instead of a strange bug in a screen later.
 */
export function readData<T>(schema: { parse: (value: unknown) => T }, body: unknown): T {
  const data = typeof body === 'object' && body !== null && 'data' in body ? body.data : undefined;
  return schema.parse(data);
}
