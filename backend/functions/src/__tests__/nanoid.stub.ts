let counter = 0;
export function nanoid(size = 12): string {
  counter += 1;
  return `id_${counter}`.padEnd(size, "0").slice(0, size);
}
