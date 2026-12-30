import { ClerkProvider } from "@clerk/nextjs";
import { shadcn } from "@clerk/ui/themes";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import numaindaIcon from '@/src/assets/numainda_new_icon.svg';
import { Toaster } from "@/components/ui/sonner";
import { AuthNotifier } from "@/components/auth-notifier";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Numainda",
  description: "AI CSR Agent",
  icons: {
    icon: numaindaIcon.src,
  }
};

export default function RootLayout({ children, }: Readonly<{ children: React.ReactNode; }>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} font-sans`}
    >
      <body className="bg-paper text-ink">
        <ClerkProvider
          appearance={{ theme: shadcn }}
          signInFallbackRedirectUrl="/dashboard"
          signUpFallbackRedirectUrl="/dashboard"
        >
          {children}
          <AuthNotifier />
          <Toaster position="top-right" richColors closeButton />
        </ClerkProvider>
        <Analytics />
      </body>
    </html>
  );
}
