export interface SearchableOption {
  value: string;
  label: string;
  sublabel?: string;
  searchText?: string;
}

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9+]/g, "");
}

export function filterSelectOptions<T extends SearchableOption>(
  options: readonly T[],
  query: string
): T[] {
  const needle = normalizeSearchText(query);
  if (!needle) return [...options];

  return options.filter((option) => {
    const haystack = normalizeSearchText(
      [option.label, option.value, option.sublabel, option.searchText]
        .filter(Boolean)
        .join(" ")
    );
    return haystack.includes(needle);
  });
}
