import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import NavBar from "@/components/NavBar";
import Footer from "@/components/Footer";
import StickyMobileBar from "@/components/StickyMobileBar";
import BackToTop from "@/components/BackToTop";
import { site } from "@/lib/site";
import { CONTACT_CONSENT } from "@/lib/admin/comment-types";
import "../post-body.css";

// Keep this page true to what the code does. If you add a form field, a cookie,
// an analytics tool or a new service provider, update the matching section.
const UPDATED = "December 1, 2026";

const description =
  "How Pacific Friendly Realty, Santa Fe Hills SD and Lomas Verdes Estates collect, use and protect your information, and how to see or delete it.";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description,
  alternates: { canonical: "/privacy" },
  openGraph: { title: "Privacy Policy | Lara Gabriele", description, url: "/privacy" },
};

const SECTIONS = [
  ["who", "Who we are"],
  ["collect", "What we collect"],
  ["use", "How we use it"],
  ["share", "Who we share it with"],
  ["cookies", "Cookies and site statistics"],
  ["calls", "Calls and text messages"],
  ["keep", "How long we keep it"],
  ["rights", "Your choices and rights"],
  ["security", "Security"],
  ["children", "Children"],
  ["changes", "Changes to this policy"],
  ["contact", "Contact us"],
] as const;

export default function PrivacyPage() {
  const email = site.email;
  return (
    <>
      <NavBar />
      <main className="flex-1">
        <section id="top" className="bg-ink text-cream">
          <div className="mx-auto max-w-[calc(680px+3rem)] lg:max-w-[calc(680px+5rem)] px-6 lg:px-10 pt-28 pb-10 md:pt-32 md:pb-12">
            <nav aria-label="Breadcrumb" className="mb-5">
              <ol className="flex flex-wrap items-center gap-1.5 text-xs text-cream/70">
                <li>
                  <Link href="/" className="hover:text-cream">Home</Link>
                </li>
                <li aria-hidden>
                  <ChevronRight size={12} />
                </li>
                <li>Privacy Policy</li>
              </ol>
            </nav>
            <h1 className="t-post-title font-display text-balance">Privacy Policy</h1>
            <p className="mt-3 text-cream/80">Last updated {UPDATED}</p>
          </div>
        </section>

        <div className="mx-auto max-w-[calc(680px+3rem)] lg:max-w-[calc(680px+5rem)] px-6 lg:px-10 py-10 md:py-14">
          <div className="rounded-3xl bg-cream-deep/60 border border-line p-5 sm:p-7">
            <h2 className="font-display text-xl md:text-[22px] text-ink">The short version</h2>
            <ul className="mt-3 space-y-2 text-base leading-[1.6] text-ink-body list-disc pl-5">
              <li>We only collect what you choose to send us, plus basic, anonymous site statistics.</li>
              <li>We never sell your information, and we don&rsquo;t use advertising or tracking cookies.</li>
              <li>Blog comments appear only after Lara reviews them. Your email and phone are never published.</li>
              <li>We call or text you only if you ask us to or tick the box saying it&rsquo;s OK.</li>
              <li>
                You can ask to see, correct or delete your information at any time:{" "}
                <a href={`mailto:${email}?subject=Privacy%20request`} className="underline decoration-gold underline-offset-4">
                  {email}
                </a>
                .
              </li>
            </ul>
          </div>

          <nav aria-label="On this page" className="mt-10">
            <p className="text-sm font-semibold text-ink">On this page</p>
            <ol className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-1.5 list-decimal pl-7 text-base text-ink-body">
              {SECTIONS.map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} className="underline decoration-line underline-offset-4 hover:decoration-gold">
                    {label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="post-body mt-10 [&_h2]:scroll-mt-28">
            <h2 id="who">1. Who we are</h2>
            <p>
              This policy covers <strong>pacificfriendlyrealty.com</strong>, <strong>santafehillssd.com</strong> and{" "}
              <strong>lomasverdesestates.com</strong> (the &ldquo;websites&rdquo;). They are run by {site.agent}, {site.title} (CA DRE #
              {site.dreLicense}), doing business as {site.brand}, with {site.brokerageLegal} (CA DRE #{site.brokerageDre}) as the responsible
              broker. &ldquo;We&rdquo;, &ldquo;us&rdquo; and &ldquo;our&rdquo; mean Lara and the small team that helps her run these websites.
            </p>

            <h2 id="collect">2. What we collect</h2>
            <h3>Information you give us</h3>
            <ul>
              <li>
                <strong>Contact and home value forms:</strong> your name, email, phone number, message, what you&rsquo;re looking for (buying,
                selling, etc.), the neighborhood you&rsquo;re interested in and, for a home value estimate, the property address.
              </li>
              <li>
                <strong>Blog comments:</strong> your name and comment, which are published once approved, and your email and (optional) phone
                number, which are <em>never</em> published. If you give a phone number, we also record whether you ticked &ldquo;
                {CONTACT_CONSENT}&rdquo; and when.
              </li>
              <li>
                <strong>Newsletter and listing alerts:</strong> your email address, and any interests you choose.
              </li>
            </ul>
            <p>
              If you contact us more than once, we keep it together under your email address so we have the full picture when we reply.
            </p>
            <h3>Information collected automatically</h3>
            <ul>
              <li>
                <strong>With a form or comment:</strong> the page you sent it from, your approximate location (city, region and country, estimated
                by our hosting provider from your internet address) and whether you used a phone or a computer. This helps us answer in the right
                context.
              </li>
              <li>
                <strong>Likes (👍) on comments:</strong> to allow one like per comment per person, we store a scrambled code made from your
                internet address with a secret key. The address itself is not stored and the code can&rsquo;t be turned back into it.
              </li>
              <li>
                <strong>Site statistics:</strong> pages viewed, the website that referred you, approximate location, device type and time of day.
                See <a href="#cookies">Cookies and site statistics</a>.
              </li>
            </ul>
            <p>We don&rsquo;t ask for, and please don&rsquo;t send through the websites, sensitive information such as Social Security, bank or health details.</p>

            <h2 id="use">3. How we use it</h2>
            <ul>
              <li>To reply to you and provide the real estate services you ask for.</li>
              <li>To publish your blog comment and Lara&rsquo;s answer, after review.</li>
              <li>To send the newsletter or listing alerts you signed up for (every email has an unsubscribe link).</li>
              <li>To keep the websites secure and free of spam, and to understand which pages are useful.</li>
              <li>To meet our legal and real estate record-keeping obligations.</li>
            </ul>
            <p>We don&rsquo;t use your information for automated decisions about you, and we don&rsquo;t build advertising profiles.</p>

            <h2 id="share">4. Who we share it with</h2>
            <p>
              <strong>We do not sell your personal information, and we do not &ldquo;share&rdquo; it for cross-context behavioral advertising</strong>{" "}
              (as those terms are used in California law). We only pass information to:
            </p>
            <ul>
              <li>
                <strong>Service providers that run the websites for us</strong>, under contracts that limit how they use it: Vercel (hosting),
                Neon (database), Resend (delivers form notifications to Lara&rsquo;s inbox) and Flodesk (newsletter emails, only if you sign up).
              </li>
              <li>
                <strong>Embedded content:</strong> some pages show maps from OpenStreetMap or Google Maps, or videos from YouTube. Those load
                directly from the provider, which receives your internet address like any website you visit and applies its own privacy policy.
              </li>
              <li>
                <strong>Lara&rsquo;s brokerage, eXp Realty</strong>, when required for supervision and real estate records.
              </li>
              <li>
                <strong>People involved in your transaction</strong>, if you become a client and only as needed (for example a lender, escrow or
                title company), with your knowledge.
              </li>
              <li>
                <strong>Authorities</strong>, when the law requires it or to protect anyone&rsquo;s rights and safety.
              </li>
            </ul>

            <h2 id="cookies">5. Cookies and site statistics</h2>
            <p>
              We don&rsquo;t use advertising or tracking cookies, Google Analytics, Facebook pixels or similar tools. Our own site statistics work
              without cookies: each visit is counted with an anonymous code that changes every day and is deleted within two days. We keep only
              totals (for example &ldquo;120 visits from San Marcos this week&rdquo;) for about two years.
            </p>
            <p>
              If you comment, your browser may remember your name and email on your own device (in &ldquo;local storage&rdquo;) so you
              don&rsquo;t have to type them again. That stays on your device. You can clear it in your browser settings at any time. Your phone
              number is never remembered this way.
            </p>
            <p>
              Because we don&rsquo;t sell or share information or track you across websites, there&rsquo;s nothing to opt out of. We still honor
              Global Privacy Control and &ldquo;Do Not Track&rdquo; signals.
            </p>

            <h2 id="calls">6. Calls and text messages</h2>
            <p>
              We only call or text you if you ask us to (for example, by giving your number on a contact form to be called back) or if you
              ticked &ldquo;{CONTACT_CONSENT}&rdquo; with a blog comment. That consent is never required to use the websites or our services. You
              can withdraw it any time by telling us or replying STOP to a text. Message and data rates from your carrier may apply.
            </p>

            <h2 id="keep">7. How long we keep it</h2>
            <ul>
              <li>Messages, form details and comment contact details: as long as we need them to help you and to meet real estate record-keeping rules, or until you ask us to delete them where the law allows.</li>
              <li>Published comments: until you or we remove them. Comments we don&rsquo;t approve may be deleted at any time.</li>
              <li>Site statistics: anonymous daily codes for two days; totals for about two years.</li>
            </ul>

            <h2 id="rights">8. Your choices and rights</h2>
            <p>You can ask us at any time to:</p>
            <ul>
              <li>tell you what personal information we have about you and give you a copy;</li>
              <li>correct it;</li>
              <li>delete it (including removing your email and phone from any comments). We may keep what the law requires us to;</li>
              <li>stop emails (use the unsubscribe link) or calls and texts.</li>
            </ul>
            <p>
              California residents have these rights under the California Consumer Privacy Act (CCPA/CPRA), along with the right to opt out of
              the sale or sharing of personal information (we don&rsquo;t do either), the right to limit the use of sensitive personal
              information (we don&rsquo;t collect any for that purpose) and the right not to be treated differently for using these rights. We
              honor these requests from everyone, wherever you live.
            </p>
            <p>
              To make a request, email{" "}
              <a href={`mailto:${email}?subject=Privacy%20request`}>{email}</a> or call <a href={site.phoneHref}>{site.phone}</a>. To protect your
              information, we confirm requests by replying to the email address we have on file. You can also use an authorized agent. We
              respond within 45 days.
            </p>

            <h2 id="security">9. Security</h2>
            <p>
              The websites use encrypted connections (HTTPS). Access to the information you send is limited to Lara&rsquo;s team, through an
              admin area protected by passwords and 2-step verification. Internet addresses used for likes are stored only as scrambled codes.
              No website can promise perfect security, but we work to protect your information and will tell you if a breach affects you, as the
              law requires.
            </p>

            <h2 id="children">10. Children</h2>
            <p>
              The websites are meant for adults and are not directed to children under 13. We don&rsquo;t knowingly collect information from
              them. If you think a child has sent us information, contact us and we&rsquo;ll delete it.
            </p>

            <h2 id="changes">11. Changes to this policy</h2>
            <p>
              If we change how we handle information, we&rsquo;ll update this page and the &ldquo;Last updated&rdquo; date at the top. For
              significant changes that affect information you already gave us, we&rsquo;ll let you know.
            </p>

            <h2 id="contact">12. Contact us</h2>
            <p>
              Questions or requests about your privacy:
              <br />
              <strong>
                {site.agent}, {site.title}
              </strong>{" "}
              · {site.brand}
              <br />
              Email: <a href={`mailto:${email}?subject=Privacy%20request`}>{email}</a>
              <br />
              Phone: <a href={site.phoneHref}>{site.phone}</a>
              <br />
              Brokerage: {site.brokerageLegal}, CA DRE #{site.brokerageDre}
            </p>
          </div>
        </div>
      </main>
      <Footer />
      <StickyMobileBar />
      <BackToTop />
    </>
  );
}
