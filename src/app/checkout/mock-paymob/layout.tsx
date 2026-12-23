import { notFound } from "next/navigation";

export default function MockPaymobLayout({ children }: { children: React.ReactNode }) {
  // The simulator must never be visible on a production site.
  if (process.env.NODE_ENV === "production") notFound();
  return children;
}
