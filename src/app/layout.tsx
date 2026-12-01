import { type Metadata, type Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/utils/auth-provider";
import { ThemeProvider } from "@/components/utils/theme-provider";
import { AppShell } from "@/components/layout/app-shell";
import { Toaster } from "@/components/ui/sonner";
import { isDevTestingEnabled } from "@/lib/dev-testing";

export const metadata: Metadata = {
  title: { default: "ibLedger", template: "%s · ibLedger" },
  description: "Track where your money sits and what it's for.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isDevTesting = isDevTestingEnabled();

  return (
    <AuthProvider devTesting={isDevTesting}>
      <html lang="en" suppressHydrationWarning>
        <body>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <div>
              <AppShell devTesting={isDevTesting}>{children}</AppShell>
            </div>
            <Toaster />
          </ThemeProvider>
        </body>
      </html>
    </AuthProvider>
  );
}
