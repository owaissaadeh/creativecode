import Link from "@/components/site/NavLink";
import { useTitle } from "@/components/site/useTitle";

export default function NotFound() {
  useTitle("الصفحة غير موجودة");
  return (
    <main className="page">
      <section className="tile cta"><h1>هالصفحة مش موجودة</h1><Link href="/" className="btn btn-ink">ارجع للرئيسية</Link></section>
    </main>
  );
}
