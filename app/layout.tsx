import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "LAWASIA 名古屋2027",
  description: "地元実行委員会",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" className="h-full">
      <body className="min-h-full flex flex-col text-stone-800">
        <Header />
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6">{children}</main>
        <footer className="text-center text-xs text-stone-400 py-4">
          LAWASIA 名古屋2027 地元実行委員会
        </footer>
      </body>
    </html>
  );
}
