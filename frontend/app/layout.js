import './globals.css'
import { Providers } from '../components/providers'

export const metadata = {
  title: 'PDF Workspace',
  description: 'Professional PDF editing tools for business and individuals',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  )
}
