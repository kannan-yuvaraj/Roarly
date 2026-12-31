// A template (not a layout) re-mounts on every navigation, so each page
// arrives with one entrance.
export default function SiteTemplate({ children }: { children: React.ReactNode }) {
  return <div className="view-in">{children}</div>;
}
