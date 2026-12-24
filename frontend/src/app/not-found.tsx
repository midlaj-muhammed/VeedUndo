import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-col min-h-dvh">
      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="text-center">
          <p className="price text-7xl text-accent mb-4">404</p>
          <h1 className="mb-3">Page not found</h1>
          <p className="text-soft mb-8">The page you&apos;re looking for doesn&apos;t exist.</p>
          <Link href="/" className="btn btn-primary btn-lg">Back to home</Link>
        </div>
      </main>
    </div>
  );
}
