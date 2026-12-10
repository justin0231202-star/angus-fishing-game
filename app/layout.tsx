import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Angus 釣魚日",
  description: "釣魚、挑戰排行榜，尋找通往地獄釣場的寶箱。",
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant">
      <body className="antialiased">{children}</body>
    </html>
  );
}
