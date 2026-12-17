import Link from "next/link";

/**
 * Public site footer (landing page, available projects, policy pages).
 */
export function SiteFooter({ className = "" }: { className?: string }) {
  return (
    <footer className={`relative bg-white/80 backdrop-blur-sm border-t border-[#FFE0AF] ${className}`}>
      <div className="container mx-auto px-4 py-8 md:py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
          {/* Brand */}
          <div className="md:col-span-2">
            <div className="flex items-center space-x-2 mb-4">
              <Link href="/" className="border-r pr-4">
                <img src="/icons/oyntcda-logo.svg" className="h-12 w-12 md:h-16 md:w-16" alt="oyntcda logo" />
              </Link>
              <Link href="/" className="px-2">
                <img src="/icons/oyo-logo.png" className="h-8 w-8 md:h-12 md:w-12" alt="oyo state logo" />
              </Link>
            </div>
            <p className="text-[#383F1E] max-w-md text-xs md:text-sm leading-relaxed">
              A government-led initiative transforming urban landscapes through innovative public-private partnerships.
              Building sustainable, smart cities for future generations.
            </p>
          </div>

          {/* Contact */}
          <div id="contact">
            <h3 className="font-semibold mb-3 md:mb-4 text-[#040404] text-sm md:text-base">Contact Info</h3>
            <div className="space-y-2 text-xs md:text-sm text-[#383F1E]">
              <div>📍 Aba Akinjide Rd, Agodi GRA, Ibadan, Oyo State, Nigeria</div>
              <div>📞 09114444144</div>
              <div>✉️ enquiries@oyntcda.oy.gov.ng</div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-[#FFE0AF] mt-8 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="text-[#383F1E] text-xs md:text-sm text-center md:text-left">
            © {new Date().getFullYear()} OYNTCDA Partnership Portal. All rights reserved.
          </div>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Link href="/privacy" className="text-[#383F1E] hover:text-[#C13C3D] transition-colors text-xs md:text-sm">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-[#383F1E] hover:text-[#C13C3D] transition-colors text-xs md:text-sm">
              Terms of Use
            </Link>
            <Link href="/accessibility" className="text-[#383F1E] hover:text-[#C13C3D] transition-colors text-xs md:text-sm">
              Accessibility
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default SiteFooter;
