import { useT } from "../../i18n";
import { Icon } from "../../ui";
import { useDemo } from "../demo/DemoStore";

type BarProps = {
  placeholder?: string;
  options?: string[];
  search: string;
  onSearch(value: string): void;
  filter: string;
  onFilter(value: string): void;
};

/** The prototype's search box and filter select, controlled by the caller. Labels are i18n keys. */
export function SearchFilterBar({
  placeholder = "Search records...",
  options = ["All", "Needs review", "Approved", "Draft"],
  search,
  onSearch,
  filter,
  onFilter,
}: BarProps) {
  const t = useT();
  return (
    <div className="toolbar">
      <div className="search">
        <Icon name="search" />
        <input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={t(placeholder)}
          aria-label={t(placeholder)}
        />
      </div>
      <div className="select-wrap">
        <Icon name="filter" size={15} />
        <select value={filter} onChange={(e) => onFilter(e.target.value)} aria-label={t("Filter")}>
          {options.map((option) => (
            <option key={option} value={option}>
              {t(option)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

/** The prototype's search box and filter select, bound to the demo store's search and filter. */
export const Searchbar = ({
  placeholder = "Search records...",
  options = ["All", "Needs review", "Approved", "Draft"],
  allLabel,
}: {
  placeholder?: string;
  options?: string[];
  allLabel?: string;
}) => {
  const { search, setSearch, filter, setFilter } = useDemo();
  return (
    <SearchFilterBar
      placeholder={placeholder}
      options={options}
      search={search}
      onSearch={setSearch}
      filter={filter === "All" && allLabel ? allLabel : filter}
      onFilter={setFilter}
    />
  );
};
