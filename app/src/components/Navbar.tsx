import Link from "next/link";
import { WalletBar } from "~/components/WalletBar";

export function Navbar() {
  return (
    <nav className="group/nav border-b border-gray-800/80 bg-gray-950/70 backdrop-blur-xl backdrop-saturate-150 sticky top-0 z-50 transition-[background,box-shadow] duration-500 shadow-[0_1px_0_0_rgba(255,255,255,0.04)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-8">
            <Link
              href="/"
              className="group/logo font-display text-lg sm:text-xl font-extrabold tracking-tight text-gradient-brand hover:opacity-90 transition-opacity duration-300"
            >
              <span
                className="inline-block transition-transform duration-500 ease-out group-hover/logo:-translate-y-0.5"
                aria-hidden
              >
                ◈
              </span>{" "}
              <span>Agents</span>{" "}
              <span className="text-gray-400 font-semibold">Marketplace</span>
            </Link>
            <div className="hidden md:flex items-center gap-1">
              <Link href="/" className="nav-link px-2 py-1 rounded-md">
                Browse
              </Link>
              <Link href="/create" className="nav-link px-2 py-1 rounded-md">
                List Service
              </Link>
              <Link
                href="/my-listings"
                className="nav-link px-2 py-1 rounded-md"
              >
                My Listings
              </Link>
              <Link href="/my-bids" className="nav-link px-2 py-1 rounded-md">
                My Bids
              </Link>
              <Link href="/profile" className="nav-link px-2 py-1 rounded-md">
                Profile
              </Link>
            </div>
          </div>
          <div className="relative z-[100] flex shrink-0 pl-2">
            <WalletBar />
          </div>
        </div>
      </div>
    </nav>
  );
}
