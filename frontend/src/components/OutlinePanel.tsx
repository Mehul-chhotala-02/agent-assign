import type { OutlineItem } from "../api";

export function OutlinePanel({
  items,
  loading,
}: {
  items: OutlineItem[];
  loading: boolean;
}) {
  return (
    <section className="panel">
      <header className="panel-head">
        <h1>Outline</h1>
        <span>
          {loading ? "loading" : `${items.length} item${items.length === 1 ? "" : "s"}`}
        </span>
      </header>
      {items.length === 0 ? (
        <p className="empty">Nothing here yet.</p>
      ) : (
        <ol className="items">
          {items.map((item) => (
            <li key={item.id}>
              <span className="n">{item.position}</span>
              <div>
                <strong>{item.title}</strong>
                {item.description ? <p>{item.description}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
