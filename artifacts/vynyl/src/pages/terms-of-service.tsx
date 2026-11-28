import { useEffect } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { FileText, ArrowLeft } from "lucide-react";

export default function TermsOfService() {
  useEffect(() => {
    document.title = "Terms of Service | Vynyl";
  }, []);

  return (
    <div className="min-h-screen w-full bg-background">
      <div className="max-w-2xl mx-auto px-5 py-6 pb-24">
        {/* Header */}
        <div className="flex items-center gap-3 mb-8">
          <Link href="/profile"
            className="w-9 h-9 rounded-xl bg-white/5 border border-white/8 flex items-center justify-center hover:bg-white/10 transition-colors">
            <ArrowLeft className="w-4 h-4 text-muted-foreground" />
          </Link>
          <h1 className="text-xl font-bold text-foreground">Terms of Service</h1>
        </div>

        {/* Hero */}
        <motion.div
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="relative rounded-3xl border border-white/[0.06] p-6 text-center overflow-hidden mb-8"
          style={{ background: "linear-gradient(135deg, rgba(245,158,11,0.08) 0%, rgba(239,68,68,0.06) 100%)" }}
        >
          <div className="w-14 h-14 rounded-2xl bg-primary/15 text-primary flex items-center justify-center mx-auto mb-3">
            <FileText className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-serif font-bold text-foreground">Terms of Service</h2>
          <p className="text-xs text-muted-foreground/50 mt-2">Last updated: July 28, 2026</p>
        </motion.div>

        {/* Content */}
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="space-y-6 text-sm text-muted-foreground/70 leading-relaxed"
        >
          <Section title="1. Acceptance of Terms">
            <p className="mb-3">
              By accessing or using Vynyl ("the App"), you agree to be bound by these Terms of Service.
              If you do not agree with any part of these terms, you may not use the App. We reserve
              the right to modify these terms at any time, and your continued use constitutes acceptance
              of any changes.
            </p>
          </Section>

          <Section title="2. Description of Service">
            <p className="mb-3">
              Vynyl is a personal music streaming application that provides access to music content
              through integrated third-party services. The App allows you to:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li>Stream music from various sources including YouTube Music.</li>
              <li>Create and manage personal playlists and libraries.</li>
              <li>Like, save, and organize your favorite tracks.</li>
              <li>Discover new music through recommendations and search.</li>
              <li>Share music content with others through shareable links.</li>
            </ul>
          </Section>

          <Section title="3. User Accounts">
            <p className="mb-3">
              You are responsible for maintaining the confidentiality of your account credentials.
              You agree to:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li>Provide accurate and complete information when creating your account.</li>
              <li>Notify us immediately of any unauthorized use of your account.</li>
              <li>Not share your account credentials with others.</li>
              <li>Not create multiple accounts for the same individual.</li>
              <li>Accept responsibility for all activities that occur under your account.</li>
            </ul>
          </Section>

          <Section title="4. Acceptable Use">
            <p className="mb-3">You agree not to use Vynyl to:</p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li>Violate any applicable laws or regulations.</li>
              <li>Infringe upon the rights of others, including intellectual property rights.</li>
              <li>Attempt to gain unauthorized access to any part of the App or its systems.</li>
              <li>Use automated tools (bots, scrapers) to access or interact with the App.</li>
              <li>Distribute malware, spam, or other harmful content.</li>
              <li>Interfere with or disrupt the App's functionality or servers.</li>
              <li>Redistribute or resell access to the App or its content.</li>
            </ul>
          </Section>

          <Section title="5. Intellectual Property">
            <p className="mb-3">
              All content, design, graphics, code, and other materials within Vynyl are the intellectual
              property of Vynyl and are protected by copyright, trademark, and other intellectual property
              laws. Music content is provided by third-party services and is subject to their respective
              terms and licensing agreements.
            </p>
            <p>
              You may not reproduce, distribute, modify, create derivative works of, publicly display,
              or exploit any content from the App without prior written permission.
            </p>
          </Section>

          <Section title="6. Music Content and Licensing">
            <p className="mb-3">
              Vynyl streams music through third-party APIs (including YouTube Music). All music content
              is owned by the respective rights holders. You acknowledge that:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li>Music availability may vary by region and is subject to change.</li>
              <li>You are granted a limited, non-exclusive license to stream content for personal use.</li>
              <li>You may not download, record, or redistribute music content from the App.</li>
              <li>Content may be removed or made unavailable at any time without notice.</li>
            </ul>
          </Section>

          <Section title="7. User-Generated Content">
            <p className="mb-3">
              You retain ownership of content you create within the App, such as playlists and
              profile information. By creating content, you grant Vynyl a non-exclusive license to
              store, display, and process this content solely for the purpose of providing the service.
            </p>
          </Section>

          <Section title="8. Privacy">
            <p className="mb-3">
              Your use of Vynyl is also governed by our{" "}
              <Link href="/privacy" className="text-primary hover:text-primary/80 transition-colors">
                Privacy Policy
              </Link>, which describes how we collect, use, and protect your personal information.
              By using the App, you consent to the collection and use of data as described therein.
            </p>
          </Section>

          <Section title="9. Disclaimers">
            <p className="mb-3">
              Vynyl is provided "as is" and "as available" without warranties of any kind, either
              express or implied. We do not warrant that:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li>The App will be uninterrupted, timely, secure, or error-free.</li>
              <li>Results obtained from the App will be accurate or reliable.</li>
              <li>The quality of any content or services obtained through the App will meet your expectations.</li>
              <li>Any errors in the App will be corrected.</li>
            </ul>
          </Section>

          <Section title="10. Limitation of Liability">
            <p>
              To the maximum extent permitted by law, Vynyl and its operators shall not be liable for
              any indirect, incidental, special, consequential, or punitive damages resulting from your
              use of or inability to use the App. Our total liability shall not exceed the amount you
              paid us (if any) in the twelve months preceding the claim.
            </p>
          </Section>

          <Section title="11. Termination">
            <p className="mb-3">
              We reserve the right to suspend or terminate your access to Vynyl at our sole discretion,
              without notice, for conduct that we believe violates these Terms or is harmful to other
              users, us, or third parties, or for any other reason.
            </p>
          </Section>

          <Section title="12. Governing Law">
            <p>
              These Terms shall be governed by and construed in accordance with applicable laws,
              without regard to conflict of law principles. Any disputes arising from these Terms
              shall be resolved in the appropriate courts of the applicable jurisdiction.
            </p>
          </Section>

          <Section title="13. Changes to Terms">
            <p>
              We may revise these Terms of Service at any time. Changes will be posted on this page
              with an updated revision date. It is your responsibility to review these Terms periodically.
              Continued use of Vynyl after changes constitutes acceptance of the revised Terms.
            </p>
          </Section>

          <Section title="14. Contact">
            <p>
              For questions about these Terms of Service, please contact us at{" "}
              <a href="mailto:sidhuxgodofficial@gmail.com" className="text-primary hover:text-primary/80 transition-colors">
                sidhuxgodofficial@gmail.com
              </a>.
            </p>
          </Section>
        </motion.div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/[0.06] p-5" style={{ background: "rgba(255,255,255,0.02)" }}>
      <h3 className="text-base font-bold text-foreground mb-3">{title}</h3>
      <div>{children}</div>
    </div>
  );
}
