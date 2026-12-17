import "./portal.css";
export const metadata = {
  title: "TableTalk Pro • Platform",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="console">{children}</div>;
}
