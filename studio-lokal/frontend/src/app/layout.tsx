import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Studio Video AI — Produksi Podcast, Presenter & Film Lokal",
  description:
    "Aplikasi Studio Produksi Video & Film AI All-in-One berbasis lokal yang super mudah dipakai.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="dark">
      <body className="min-h-screen antialiased selection:bg-indigo-500/40">
        {children}
      </body>
    </html>
  );
}
