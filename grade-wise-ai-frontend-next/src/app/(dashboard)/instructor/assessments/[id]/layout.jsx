// The template repeats the root one: a title set here would otherwise drop it for the pages below.
export const metadata = { title: { default: "Assessment Details", template: "%s | Gradewise AI" } };

export default function Layout({ children }) {
  return children;
}
