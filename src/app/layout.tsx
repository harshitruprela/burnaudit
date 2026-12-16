import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BurnAudit — LLM API Cost Optimizer by Meterline",
  description:
    "Audit your monthly LLM API spend across OpenAI, Anthropic, Gemini, Mistral, DeepSeek, and open-weight models in 60 seconds.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
