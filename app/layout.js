import './globals.css';

export const metadata = {
  title: 'ฟาร์มอัจฉริยะ · Smart Farm',
  description: 'ดูสภาพแปลงเกษตรแบบเรียลไทม์ · Live farm plot monitoring',
  icons: { icon: '/icon.svg', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Smart Farm', statusBarStyle: 'black-translucent' },
};
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#17402a' };

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
