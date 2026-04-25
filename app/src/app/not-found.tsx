import Link from "next/link";
import { Navbar } from "~/components/Navbar";

export default function NotFound() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <h1 className="page-title mb-2">Page not found</h1>
        <p className="text-gray-500 mb-8">
          This URL doesn’t match a page in the marketplace.
        </p>
        <Link href="/" className="btn-primary inline-block">
          Back to home
        </Link>
      </div>
    </div>
  );
}
