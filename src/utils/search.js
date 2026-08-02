export function matchesQuery(item, query, fields) {
  const normalizedQuery = normalize(query);

  if (!normalizedQuery) return true;

  return fields.some((field) => normalize(resolveField(item, field)).includes(normalizedQuery));
}

export function filterByQuery(items, query, fields) {
  return items.filter((item) => matchesQuery(item, query, fields));
}

function resolveField(item, field) {
  const value = typeof field === "function" ? field(item) : item[field];

  if (Array.isArray(value)) return value.join(" ");
  return value ?? "";
}

function normalize(value) {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
