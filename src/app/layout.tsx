import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ToastProvider } from "@/components/ui/Toast";
import { SessionProvider } from "@/lib/session/SessionProvider";
import { ThemeInit } from "@/components/ThemeInit";
import { BrandingInit } from "@/components/BrandingInit";
import { PwaRegister } from "@/components/PwaRegister";
import { MotionProvider } from "@/components/MotionProvider";
import "./globals.css";

// Inter dentro do projeto (de @fontsource/inter, licença OFL): o build não depende de baixar
// a fonte do Google. Com next/font/google, uma falha de rede no build derrubava o deploy.
const inter = localFont({
  variable: "--font-inter",
  display: "swap",
  src: [
    { path: "./fonts/inter-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/inter-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/inter-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/inter-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./fonts/inter-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: "Atletas Energisa",
  description: "Portal do programa de atletas Energisa",
  applicationName: "Atletas Energisa",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icons/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", type: "image/png", sizes: "180x180" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Atletas Energisa",
  },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#009bc1" },
    { media: "(prefers-color-scheme: dark)", color: "#07192d" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <ThemeInit />
        <BrandingInit />
        <PwaRegister />
        <MotionProvider>
          <ToastProvider>
            <SessionProvider>{children}</SessionProvider>
          </ToastProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
