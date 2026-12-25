import "./board.css";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gray-50" dir="ltr">
      {children}
    </div>
  );
}
export const fetchCache = "force-no-store";
