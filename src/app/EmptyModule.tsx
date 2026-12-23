import { Link } from 'react-router';

export function EmptyModule({ title, missing = false }: { title: string; missing?: boolean }) {
  return (
    <section className="panel empty-module">
      <title>{`${title} | AgriDrone`}</title>
      <h1>{title}</h1>
      <p>{missing ? 'Đường dẫn sai hoặc trang đã đổi chỗ.' : 'Module này chưa làm.'}</p>
      <Link to="/doi-tac/drone" className="button button-quiet">
        Mở quản lý drone
      </Link>
    </section>
  );
}
