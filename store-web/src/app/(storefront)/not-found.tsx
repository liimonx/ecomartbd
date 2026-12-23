import Link from "next/link";

export default function StorefrontNotFound() {
  return (
    <main className="u-py-20 u-text-center">
      <h1>Page not found</h1>
      <Link href="/collections/all">Browse all products</Link>
    </main>
  );
}
