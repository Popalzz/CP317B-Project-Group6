import { Link } from "react-router-dom";
import { Empty, Icon } from "../../components/ui";

export default function MenuManagement() {
  return (
    <main className="page page-narrow">
      <Link to="/restaurant" className="back-link">
        <Icon name="arrowLeft" size={16} stroke={2.6} /> Back to the kitchen
      </Link>
      <div className="page-head">
        <h1>Menu management</h1>
      </div>
      <Empty icon="receipt" title="Coming soon">
        This is where you'll add dishes, change prices and hide items that are sold out.
      </Empty>
    </main>
  );
}
