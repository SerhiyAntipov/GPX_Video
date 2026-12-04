import type { Metadata } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import { LocaleProvider } from "./components/app-preferences";

export const metadata: Metadata = {
  title: "GPX Video — Your activity. Your movie.",
  description: "Turn your GPS activity into a cinematic route video.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="uk" suppressHydrationWarning>
      <body><LocaleProvider>{children}</LocaleProvider></body>
    </html>
  );
}
