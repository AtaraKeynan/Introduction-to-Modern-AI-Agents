export const metadata = {
  title: "Medium Article RAG",
  description: "Technion Introduction to AI Agents — Medium RAG assignment",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
