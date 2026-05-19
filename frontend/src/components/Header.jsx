export default function Header({ title }) {
  return (
    <header className="topbar">
      <div>
        <p>DocuSherlock workspace</p>
        <h1>{title}</h1>
      </div>
    </header>
  );
}
