import type { Metadata, Viewport } from "next";
import "@fontsource-variable/hanken-grotesk/wght.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Easy Rent Bali | Jalan Sesuka Hati",
  description: "Rental mobil Bali dengan asisten suara Live 3D Avatar Easy Rent yang siap membantu.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
