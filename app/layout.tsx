import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClientLocker",
  description:
    "A private file locker where each person sees only the client files they are allowed to see.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
