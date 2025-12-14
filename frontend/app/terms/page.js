"use client"

import { ThemeToggle } from '../../components/theme-toggle'
import { Footer } from '../../components/footer'
import Link from 'next/link'

export default function TermsPage() {
  const sections = [
    {
      title: "1. Acceptance of Terms",
      content: `By accessing and using PDF Workspace ("Service"), you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to abide by the above, please do not use this service.`
    },
    {
      title: "2. Description of Service",
      content: `PDF Workspace provides free online PDF editing tools including but not limited to: PDF merging, splitting, compression, conversion, and editing. The service is provided "as is" and "as available" without any warranties of any kind.`
    },
    {
      title: "3. Privacy and Data Security",
      content: `We take your privacy seriously. Files uploaded to PDF Workspace are processed locally in your browser whenever possible. We do not store, access, or share any of your uploaded files. All file processing is done client-side, and files are automatically removed from memory after processing.`
    },
    {
      title: "4. Acceptable Use",
      content: `You agree not to use the Service to:
      • Upload, process, or distribute any content that is illegal, harmful, threatening, abusive, harassing, defamatory, or otherwise objectionable
      • Violate any applicable laws or regulations
      • Infringe upon the intellectual property rights of others
      • Attempt to gain unauthorized access to our systems or engage in any activity that disrupts our services
      • Use the service for any commercial purposes without our express written consent`
    },
    {
      title: "5. Intellectual Property",
      content: `The Service and its original content, features, and functionality are owned by PDF Workspace and are protected by international copyright, trademark, patent, trade secret, and other intellectual property or proprietary rights laws.`
    },
    {
      title: "6. User Content",
      content: `You retain all rights to the files you upload and process using our Service. PDF Workspace does not claim any ownership rights over your content. You are solely responsible for ensuring you have the right to use and process any files you upload.`
    },
    {
      title: "7. Limitation of Liability",
      content: `In no event shall PDF Workspace, nor its directors, employees, partners, agents, suppliers, or affiliates, be liable for any indirect, incidental, special, consequential, or punitive damages, including without limitation, loss of profits, data, use, goodwill, or other intangible losses, resulting from:
      • Your use or inability to use the Service
      • Any unauthorized access to or use of our servers
      • Any interruption or cessation of transmission to or from our Service
      • Any bugs, viruses, or similar harmful code transmitted through our Service`
    },
    {
      title: "8. Disclaimer of Warranties",
      content: `THE SERVICE IS PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS. PDF WORKSPACE EXPRESSLY DISCLAIMS ALL WARRANTIES OF ANY KIND, WHETHER EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT.`
    },
    {
      title: "9. Changes to Terms",
      content: `We reserve the right to modify or replace these Terms at any time. If a revision is material, we will provide at least 30 days notice prior to any new terms taking effect. What constitutes a material change will be determined at our sole discretion.`
    },
    {
      title: "10. Contact Information",
      content: `If you have any questions about these Terms, please contact us at support@pdfoffice.com.`
    }
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      {/* Navbar */}
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg shadow-lg border-b border-gray-200/50 dark:border-gray-700/50 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <Link href="/" className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <span className="text-xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">PDF Workspace</span>
            </Link>
          </div>
          <div className="flex items-center space-x-6">
            <nav className="hidden md:flex space-x-6">
              <Link href="/" className="text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">Home</Link>
              <Link href="/about" className="text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">About</Link>
              <Link href="/contact" className="text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">Contact</Link>
            </nav>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <section className="py-16 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">Terms and Conditions</h1>
            <p className="text-gray-600 dark:text-gray-400">Last updated: December 2024</p>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg overflow-hidden">
            <div className="p-8 space-y-8">
              <p className="text-gray-600 dark:text-gray-400 leading-relaxed">
                Please read these Terms and Conditions ("Terms", "Terms and Conditions") carefully before using the PDF Workspace website and services operated by PDF Workspace ("us", "we", or "our").
              </p>

              {sections.map((section, index) => (
                <div key={index} className="border-b border-gray-200 dark:border-gray-700 pb-8 last:border-0 last:pb-0">
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">{section.title}</h2>
                  <div className="text-gray-600 dark:text-gray-400 leading-relaxed whitespace-pre-line">
                    {section.content}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Agreement Box */}
          <div className="mt-8 bg-blue-50 dark:bg-blue-900/30 rounded-2xl p-6 text-center">
            <p className="text-gray-700 dark:text-gray-300 mb-4">
              By using PDF Workspace, you acknowledge that you have read, understood, and agree to be bound by these Terms and Conditions.
            </p>
            <Link 
              href="/"
              className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all shadow-lg"
            >
              I Understand, Continue to PDF Workspace
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
