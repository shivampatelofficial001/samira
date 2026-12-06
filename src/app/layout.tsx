import type { Metadata } from "next";
import {
  Commissioner,
  Noto_Sans_Gujarati,
  Poppins,
  Spline_Sans_Mono,
} from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
});

const commissioner = Commissioner({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
});

const notoGujarati = Noto_Sans_Gujarati({
  subsets: ["gujarati"],
  variable: "--font-gujarati",
});

const splineMono = Spline_Sans_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "SAMIRA by Alphabet Infosystems — Personal & Business AI OS",
  description:
    "Light-only frosted-glass Personal and Business AI Operating Assistant by Alphabet Infosystems.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${commissioner.variable} ${poppins.variable} ${notoGujarati.variable} ${splineMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
