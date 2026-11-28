import { useEffect } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { Shield, ArrowLeft, Disc3 } from "lucide-react";

export default function PrivacyPolicy() {
  useEffect(() => {
    document.title = "Privacy Policy | Vynyl";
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
          <h1 className="text-xl font-bold text-foreground">Privacy Policy</h1>
        </div>

        {/* Hero */}
        <motion.div
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="relative rounded-3xl border border-white/[0.06] p-6 text-center overflow-hidden mb-8"
          style={{ background: "linear-gradient(135deg, rgba(14,165,233,0.08) 0%, rgba(139,92,246,0.06) 100%)" }}
        >
          <div className="w-14 h-14 rounded-2xl bg-primary/15 text-primary flex items-center justify-center mx-auto mb-3">
            <Shield className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-serif font-bold text-foreground">Privacy Policy</h2>
          <p className="text-xs text-muted-foreground/50 mt-2">Last updated: July 28, 2026</p>
        </motion.div>

        {/* Content */}
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="space-y-6 text-sm text-muted-foreground/70 leading-relaxed"
        >
          <Section title="1. Introduction">
            Welcome to Vynyl ("we," "our," or "us"). We are committed to protecting your privacy.
            This Privacy Policy explains how we collect, use, disclose, and safeguard your information
            when you use our music streaming application. By using Vynyl, you agree to the collection
            and use of information in accordance with this policy.
          </Section>

          <Section title="2. Information We Collect">
            <p className="mb-3">We collect information that you provide directly and information generated through your use of the app:</p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li><strong className="text-foreground/80">Account Information:</strong> Username, email address, and profile picture when you create an account.</li>
              <li><strong className="text-foreground/80">Usage Data:</strong> Tracks played, playlists created, listening history, search queries, and interaction patterns within the app.</li>
              <li><strong className="text-foreground/80">Device Information:</strong> Device type, operating system, browser type, and IP address for authentication and security purposes.</li>
              <li><strong className="text-foreground/80">Preferences:</strong> Audio settings, language preferences, theme customizations, and notification settings stored locally on your device.</li>
            </ul>
          </Section>

          <Section title="3. How We Use Your Information">
            <p className="mb-3">We use the collected information for the following purposes:</p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li>To provide, maintain, and improve the Vynyl streaming experience.</li>
              <li>To personalize your music recommendations and discovery suggestions.</li>
              <li>To track listening statistics and generate your profile insights.</li>
              <li>To detect and prevent fraud, abuse, and unauthorized access.</li>
              <li>To communicate with you about updates, features, and support.</li>
              <li>To comply with legal obligations and enforce our terms.</li>
            </ul>
          </Section>

          <Section title="4. Data Storage and Security">
            <p className="mb-3">
              Your data is stored securely using industry-standard encryption and security practices.
              We implement the following measures:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li>All data transmissions are encrypted using TLS/SSL protocols.</li>
              <li>Passwords are hashed and salted before storage.</li>
              <li>Access to personal data is restricted to authorized personnel only.</li>
              <li>Regular security audits and vulnerability assessments are conducted.</li>
            </ul>
          </Section>

          <Section title="5. Data Sharing and Third Parties">
            <p className="mb-3">
              We do not sell your personal information to third parties. We may share data with:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li><strong className="text-foreground/80">Service Providers:</strong> Trusted partners who assist in operating the app (hosting, analytics, music catalog services).</li>
              <li><strong className="text-foreground/80">Legal Requirements:</strong> When required by law, court order, or governmental regulation.</li>
              <li><strong className="text-foreground/80">Business Transfers:</strong> In connection with a merger, acquisition, or sale of assets, with prior notice.</li>
            </ul>
          </Section>

          <Section title="6. Your Rights and Choices">
            <p className="mb-3">You have the following rights regarding your data:</p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li><strong className="text-foreground/80">Access:</strong> Request a copy of all personal data we hold about you.</li>
              <li><strong className="text-foreground/80">Correction:</strong> Request correction of inaccurate or incomplete data.</li>
              <li><strong className="text-foreground/80">Deletion:</strong> Request deletion of your personal data and account.</li>
              <li><strong className="text-foreground/80">Export:</strong> Download your music library and listening data in a portable format.</li>
              <li><strong className="text-foreground/80">Opt-Out:</strong> Disable personalized recommendations and data collection features.</li>
            </ul>
          </Section>

          <Section title="7. Local Data and Offline Features">
            <p className="mb-3">
              Vynyl stores certain data locally on your device using browser storage (localStorage).
              This includes your preferences, liked tracks, and listening history for offline access.
              This data remains on your device and is not transmitted unless you explicitly sync it.
              Clearing your browser data will remove this local information.
            </p>
          </Section>

          <Section title="8. Cookies and Tracking">
            <p className="mb-3">
              Vynyl uses minimal cookies necessary for authentication and session management.
              We do not use advertising cookies or third-party tracking scripts.
              Analytics data is collected anonymously to improve app performance and user experience.
            </p>
          </Section>

          <Section title="9. Children's Privacy">
            <p className="mb-3">
              Vynyl is not intended for users under the age of 13. We do not knowingly collect
              personal information from children. If we become aware that a child has provided
              us with personal data, we will take steps to delete such information promptly.
            </p>
          </Section>

          <Section title="10. Changes to This Policy">
            <p className="mb-3">
              We may update this Privacy Policy from time to time. We will notify you of any
              material changes by posting the new policy on this page and updating the "Last updated"
              date. Your continued use of Vynyl after changes constitutes acceptance of the updated policy.
            </p>
          </Section>

          <Section title="11. Contact Us">
            <p>
              If you have any questions or concerns about this Privacy Policy or our data practices,
              please contact us at{" "}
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
