import { Filter, X } from "lucide-react";
import { SummaryCard } from "./ui.jsx";

export function FilterPanel({ controls = [], filters = [], onClear, stats = [] }) {
  const hasControls = controls.length > 0;

  return (
    <section className="panel filter-panel">
      <div className="filter-row">
        {hasControls
          ? controls.map((control) => (
              <label key={control.id} className="filter-button filter-select">
                <Filter size={17} />
                <span>{control.label}</span>
                <select value={control.value} onChange={(event) => control.onChange(event.target.value)}>
                  {control.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            ))
          : filters.map((filter) => (
              <button key={filter} className="filter-button">
                <Filter size={17} />
                <span>{filter}</span>
              </button>
            ))}
        {(hasControls || filters.length > 0) && (
          <button className="filter-button clear" onClick={onClear} disabled={!onClear}>
            <X size={17} />
            Limpar filtros
          </button>
        )}
      </div>
      {stats.length > 0 && (
        <div className="filter-stats">
          {stats.map(([label, value]) => (
            <SummaryCard key={label} label={label} value={value} compact />
          ))}
        </div>
      )}
    </section>
  );
}
