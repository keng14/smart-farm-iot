import './globals.css';

export const metadata = { title: 'ฟาร์มอัจฉริยะ', description: 'ดูสภาพแปลงเกษตรแบบเรียลไทม์' };

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
