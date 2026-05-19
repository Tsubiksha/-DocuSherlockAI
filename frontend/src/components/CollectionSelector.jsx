export default function CollectionSelector({ collections = [], value, onChange }) {
  return (
    <select className="select-control" value={value || ""} onChange={(event) => onChange?.(event.target.value || null)}>
      <option value="">All documents</option>
      {collections.map((collection) => (
        <option key={collection.id} value={collection.id}>{collection.name}</option>
      ))}
    </select>
  );
}
