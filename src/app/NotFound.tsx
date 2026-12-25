import { Link } from 'react-router';

export function NotFound() {
  return (
    <section className="panel empty-module">
      <title>Không có trang này | AgriDrone</title>
      <h1>Không có trang này</h1>
      <p>Đường dẫn sai hoặc trang đã đổi chỗ.</p>
      <Link to="/" className="button button-quiet">
        Về trang đầu
      </Link>
    </section>
  );
}
