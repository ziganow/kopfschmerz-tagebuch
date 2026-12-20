import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SwRegister } from "@/components/SwRegister";
import { I18nProvider } from "@/lib/i18n";
import { translate } from "@/lib/i18n/types";
import { getServerLocale } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  return {
    title: translate(locale, "Kopfschmerztagebuch", "Headache Diary"),
    description: translate(
      locale,
      "Automatisiertes Kopfschmerztagebuch mit interaktivem Kopf-Diagramm, Wetter, Luftdruck, Zeitstrahl und PDF-Arztbericht.",
      "Automated headache diary with an interactive head diagram, weather, air pressure, timeline and PDF doctor report."
    ),
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: translate(locale, "Kopfschmerz", "Headache"),
    },
    icons: {
      icon: [
        { url: "/icon-192.png?v=2", sizes: "192x192", type: "image/png" },
        { url: "/icon.svg?v=2", type: "image/svg+xml" },
      ],
      apple: [{ url: "/apple-touch-icon.png?v=2", sizes: "180x180", type: "image/png" }],
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1120" },
  ],
};

const FOUC_SCRIPT = `
try {
  var saved = localStorage.getItem("color-scheme");
  var meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.setAttribute("content", saved === "light" || saved === "dark" ? saved : "light dark");
} catch (e) {}
`;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getServerLocale();
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: FOUC_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        <I18nProvider>
          <SwRegister />
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
