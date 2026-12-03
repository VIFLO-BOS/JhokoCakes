// Stand-ins for Next.js request-scoped modules, used ONLY when application code runs outside
// Next.js: command-line scripts (scripts/run.mjs) and Vitest. The app itself never loads these.
export const unstable_cache = (fn) => fn;
export const revalidateTag = () => {};
export const revalidatePath = () => {};
