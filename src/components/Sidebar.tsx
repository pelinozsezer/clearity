import type { Page } from "@/App";
import { isRemote } from "@/lib/journal";

const items: { page: Page; label: string; icon: React.ReactNode }[] = [
  { page: "dashboard", label: "Overview", icon: (<><rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="7" height="7" rx="1" /></>) },
  { page: "journal", label: "Journal", icon: (<><rect x="5" y="3" width="15" height="18" rx="2" />
              <path d="M9 3v18M12 8h5M12 12h5" /></>) },
  { page: "new", label: "New entry", icon: (<><path d="M12 5v14M5 12h14" /></>) },
  { page: "settings", label: "Settings", icon: (<><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></>) },
];

export function Sidebar({ page, onSelect }: { page: Page; onSelect: (p: Page) => void }) {
  return (
    <aside className="sidebar">
      <div className="brand">
          <span className="logo"
            ><svg viewBox="0 0 24 24" className="icon">
              <path d="M12 3C8 7 6 11 7 15a5 5 0 0 0 10 0c1-4-1-8-5-12Z" />
              <path d="M12 9v12" /></svg></span
          >clearity<span style={{ color: "#7a9f67" }}>.</span>
        </div>
        <div className="tag">Notice what repeats</div>
      <nav className="nav">
        {items.map((item) => (
          <button
            key={item.page}
            className={page === item.page ? "active" : ""}
            onClick={() => onSelect(item.page)}
          >
            <svg viewBox="0 0 24 24">{item.icon}</svg>
            {item.label}
          </button>
        ))}
      </nav>
      <div className="bottom">
        <strong>{isRemote() ? "Private journal" : "Local demo"}</strong>
        <br />
        {isRemote() ? "Saved to Google Sheets" : "Sample data · No AI connection"}
      </div>
    </aside>
  );
}
