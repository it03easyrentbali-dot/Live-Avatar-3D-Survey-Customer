import type { Metadata } from "next";
import "@fontsource-variable/hanken-grotesk/wght.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Easy Rent Bali | Jalan Sesuka Hati",
  description: "Rental mobil Bali dengan asisten suara Easy Rent yang siap membantu.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
