import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/plus-jakarta-sans/index.css";
import "leaflet/dist/leaflet.css";
import "./style.css";
export const metadata = {
  title: "Fullmart Admin",
  icons: { icon: "/brand.svg" },
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
