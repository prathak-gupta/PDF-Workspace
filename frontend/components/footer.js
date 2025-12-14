"use client"

import Link from 'next/link'

export function Footer() {
  const currentYear = new Date().getFullYear()
  
  return (
    <footer className="bg-gradient-to-b from-gray-900 to-gray-950 text-white relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl"></div>
      </div>
      
      <div className="max-w-7xl mx-auto px-4 py-16 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="lg:col-span-1 animate-fade-in-up">
            <div className="flex items-center space-x-3 mb-5 group">
              <div className="w-12 h-12 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center group-hover:scale-110 group-hover:rotate-3 transition-all duration-300 shadow-lg">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <span className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">PDF Workspace</span>
            </div>
            <p className="text-gray-400 text-sm leading-relaxed">
              Professional PDF tools for everyone. Merge, split, compress, convert, and edit your PDF files with ease. Fast, secure, and completely free.
            </p>
          </div>

          {/* Quick Links */}
          <div className="animate-fade-in-up delay-100">
            <h3 className="font-semibold text-lg mb-5 flex items-center gap-2">
              <span className="w-8 h-0.5 bg-gradient-to-r from-blue-500 to-transparent"></span>
              Quick Links
            </h3>
            <ul className="space-y-3 text-gray-400">
              <li><Link href="/" className="hover:text-white hover:translate-x-2 transition-all duration-200 inline-flex items-center gap-2 group"><span className="w-0 group-hover:w-2 h-0.5 bg-blue-500 transition-all"></span>Home</Link></li>
              <li><Link href="/about" className="hover:text-white hover:translate-x-2 transition-all duration-200 inline-flex items-center gap-2 group"><span className="w-0 group-hover:w-2 h-0.5 bg-blue-500 transition-all"></span>About Us</Link></li>
              <li><Link href="/contact" className="hover:text-white hover:translate-x-2 transition-all duration-200 inline-flex items-center gap-2 group"><span className="w-0 group-hover:w-2 h-0.5 bg-blue-500 transition-all"></span>Contact</Link></li>
              <li><Link href="/terms" className="hover:text-white hover:translate-x-2 transition-all duration-200 inline-flex items-center gap-2 group"><span className="w-0 group-hover:w-2 h-0.5 bg-blue-500 transition-all"></span>Terms & Conditions</Link></li>
              <li><Link href="/file-encryption" className="hover:text-cyan-400 hover:translate-x-2 transition-all duration-200 inline-flex items-center gap-2 group"><span className="w-0 group-hover:w-2 h-0.5 bg-cyan-500 transition-all"></span>🔐 File Encryption</Link></li>
            </ul>
          </div>

          {/* PDF Tools */}
          <div className="animate-fade-in-up delay-200">
            <h3 className="font-semibold text-lg mb-5 flex items-center gap-2">
              <span className="w-8 h-0.5 bg-gradient-to-r from-green-500 to-transparent"></span>
              PDF Tools
            </h3>
            <ul className="space-y-3 text-gray-400">
              <li><Link href="/merge" className="hover:text-white hover:translate-x-2 transition-all duration-200 inline-flex items-center gap-2 group"><span className="w-0 group-hover:w-2 h-0.5 bg-green-500 transition-all"></span>Merge PDF</Link></li>
              <li><Link href="/split" className="hover:text-white hover:translate-x-2 transition-all duration-200 inline-flex items-center gap-2 group"><span className="w-0 group-hover:w-2 h-0.5 bg-green-500 transition-all"></span>Split PDF</Link></li>
              <li><Link href="/compress" className="hover:text-white hover:translate-x-2 transition-all duration-200 inline-flex items-center gap-2 group"><span className="w-0 group-hover:w-2 h-0.5 bg-green-500 transition-all"></span>Compress PDF</Link></li>
              <li><Link href="/edit-pdf" className="hover:text-white hover:translate-x-2 transition-all duration-200 inline-flex items-center gap-2 group"><span className="w-0 group-hover:w-2 h-0.5 bg-green-500 transition-all"></span>Edit PDF</Link></li>
              <li><Link href="/word-to-pdf" className="hover:text-white hover:translate-x-2 transition-all duration-200 inline-flex items-center gap-2 group"><span className="w-0 group-hover:w-2 h-0.5 bg-green-500 transition-all"></span>Word to PDF</Link></li>
            </ul>
          </div>

          {/* Convert Tools */}
          <div className="animate-fade-in-up delay-300">
            <h3 className="font-semibold text-lg mb-5 flex items-center gap-2">
              <span className="w-8 h-0.5 bg-gradient-to-r from-purple-500 to-transparent"></span>
              Convert Tools
            </h3>
            <ul className="space-y-3 text-gray-400">
              <li><Link href="/pdf-to-word" className="hover:text-white hover:translate-x-2 transition-all duration-200 inline-flex items-center gap-2 group"><span className="w-0 group-hover:w-2 h-0.5 bg-purple-500 transition-all"></span>PDF to Word</Link></li>
              <li><Link href="/pdf-to-excel" className="hover:text-white hover:translate-x-2 transition-all duration-200 inline-flex items-center gap-2 group"><span className="w-0 group-hover:w-2 h-0.5 bg-purple-500 transition-all"></span>PDF to Excel</Link></li>
              <li><Link href="/images-to-pdf" className="hover:text-white hover:translate-x-2 transition-all duration-200 inline-flex items-center gap-2 group"><span className="w-0 group-hover:w-2 h-0.5 bg-purple-500 transition-all"></span>Images to PDF</Link></li>
              <li><Link href="/pdf-to-images" className="hover:text-white hover:translate-x-2 transition-all duration-200 inline-flex items-center gap-2 group"><span className="w-0 group-hover:w-2 h-0.5 bg-purple-500 transition-all"></span>PDF to Images</Link></li>
              <li><Link href="/html-to-pdf" className="hover:text-white hover:translate-x-2 transition-all duration-200 inline-flex items-center gap-2 group"><span className="w-0 group-hover:w-2 h-0.5 bg-purple-500 transition-all"></span>HTML to PDF</Link></li>
            </ul>
          </div>
        </div>

        {/* Newsletter Section - Full Width */}
        <div className="mt-12 bg-gradient-to-r from-blue-600/20 to-indigo-600/20 rounded-2xl p-6 md:p-8 border border-blue-500/20">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="text-center md:text-left">
              <h3 className="text-xl font-semibold mb-2">Stay Updated</h3>
              <p className="text-gray-400 text-sm">Subscribe to our newsletter for the latest PDF tools and tips.</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
              <input 
                type="email" 
                placeholder="Enter your email" 
                className="w-full sm:w-64 px-4 py-3 bg-gray-900/50 border border-gray-700 rounded-lg text-sm focus:outline-none focus:border-blue-500 transition-colors"
              />
              <button className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg text-sm font-medium hover:from-blue-500 hover:to-indigo-500 transition-all whitespace-nowrap">
                Subscribe
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-gray-800 mt-12 pt-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex flex-col md:flex-row items-center gap-4 text-gray-400 text-sm">
              <p>© {currentYear} PDF Workspace. All rights reserved.</p>
              <span className="hidden md:block">•</span>
              <p className="flex items-center gap-1">
                Made with <span className="text-red-500 animate-pulse">❤</span> for productivity
              </p>
            </div>
            
            {/* Social Links */}
            <div className="flex items-center gap-4">
              <span className="text-gray-500 text-sm mr-2">Follow us:</span>
              <a href="#" className="w-10 h-10 bg-gray-800 hover:bg-blue-600 rounded-lg flex items-center justify-center text-gray-400 hover:text-white transition-all duration-300 hover:scale-110">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 4.557c-.883.392-1.832.656-2.828.775 1.017-.609 1.798-1.574 2.165-2.724-.951.564-2.005.974-3.127 1.195-.897-.957-2.178-1.555-3.594-1.555-3.179 0-5.515 2.966-4.797 6.045-4.091-.205-7.719-2.165-10.148-5.144-1.29 2.213-.669 5.108 1.523 6.574-.806-.026-1.566-.247-2.229-.616-.054 2.281 1.581 4.415 3.949 4.89-.693.188-1.452.232-2.224.084.626 1.956 2.444 3.379 4.6 3.419-2.07 1.623-4.678 2.348-7.29 2.04 2.179 1.397 4.768 2.212 7.548 2.212 9.142 0 14.307-7.721 13.995-14.646.962-.695 1.797-1.562 2.457-2.549z"/>
                </svg>
              </a>
              <a href="#" className="w-10 h-10 bg-gray-800 hover:bg-gray-700 rounded-lg flex items-center justify-center text-gray-400 hover:text-white transition-all duration-300 hover:scale-110">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                </svg>
              </a>
              <a href="#" className="w-10 h-10 bg-gray-800 hover:bg-blue-700 rounded-lg flex items-center justify-center text-gray-400 hover:text-white transition-all duration-300 hover:scale-110">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                </svg>
              </a>
              <a href="#" className="w-10 h-10 bg-gray-800 hover:bg-gradient-to-r hover:from-purple-600 hover:to-pink-600 rounded-lg flex items-center justify-center text-gray-400 hover:text-white transition-all duration-300 hover:scale-110">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                </svg>
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
