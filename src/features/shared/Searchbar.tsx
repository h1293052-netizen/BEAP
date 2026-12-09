import { viInterface } from "../../i18n/viInterface";
import { Icon } from "../../ui";
import { useDemo } from "../demo/DemoStore";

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
  const { search, setSearch, filter, setFilter, lang } = useDemo();
  return (
    <div className="toolbar">
      <div className="search">
        <Icon name="search" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={placeholder}
        />
      </div>
      <div className="select-wrap">
        <Icon name="filter" size={15} />
        <select
          value={filter === "All" && allLabel ? allLabel : filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {lang === "vi" ? viInterface[option] || option : option}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
