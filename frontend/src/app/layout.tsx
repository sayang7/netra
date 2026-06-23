import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NETRA — Bengaluru Traffic Command",
  description: "Network for Enhanced Traffic Recognition & Analysis",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="h-full">{children}</body>
    </html>
  );
}
