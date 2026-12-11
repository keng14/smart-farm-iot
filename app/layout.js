import './globals.css';

export const metadata = { title: 'ฟาร์มอัจฉริยะ · Smart Farm', description: 'ดูสภาพแปลงเกษตรแบบเรียลไทม์ · Live farm plot monitoring' };
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
