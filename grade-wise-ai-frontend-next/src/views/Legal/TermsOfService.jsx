import SiteName from "@/components/SiteName.jsx";
import LegalPage from "./LegalPage.jsx";
import { CompanyName } from "./SettingText.jsx";
import SupportEmailLink from "./SupportEmailLink.jsx";

const summary = (
  <p>
    These Terms are an agreement between you and <CompanyName /> (&quot;we&quot;, &quot;us&quot;),
    which operates <SiteName />. By creating an account or using <SiteName />, you agree to them. If you do not agree,
    please do not use the service.
  </p>
);

const sections = [
  {
    id: "who-can-use",
    title: "Who can use the site",
    content: (
      <ul>
        <li>You must be at least 13 years old, or older if the law where you live requires it.</li>
        <li>If you are under 18, a parent, guardian or your school must agree to these Terms for you.</li>
        <li>Students can create their own accounts. Instructor accounts are created by an administrator.</li>
        <li>An instructor or school that registers a student must have the right to do so, including any consent the law requires.</li>
      </ul>
    ),
  },
  {
    id: "your-account",
    title: "Your account",
    content: (
      <ul>
        <li>Give accurate details and keep them current.</li>
        <li>Keep your password private and do not share your account. Tell us promptly if you think someone else has used it.</li>
        <li>On a shared computer, sign out and remove your account from the sign-in page.</li>
      </ul>
    ),
  },
  {
    id: "assessments",
    title: "Taking assessments",
    content: (
      <ul>
        <li>Assessments are timed on our server. The clock keeps running if you close the page or lose your connection, and late submissions are not accepted.</li>
        <li>Your answers must be your own, and you must follow the rules set by your instructor or school.</li>
        <li>Do not copy, publish or share assessment questions without your instructor&apos;s permission.</li>
        <li>Your instructor or school decides how results are used. We do not award qualifications.</li>
      </ul>
    ),
  },
  {
    id: "ai",
    title: "AI questions, grades and feedback",
    content: (
      <>
        <p>
          <SiteName /> uses artificial intelligence to write questions, and to grade written answers and explain those
          grades. AI can be wrong, incomplete or unfair.
        </p>
        <ul>
          <li>Instructors should check questions and grades before relying on them.</li>
          <li>AI grades should not be the only basis for an important decision about a student, such as admission, progression or discipline.</li>
          <li>If you think a question or grade is wrong, ask your instructor for a review by a person.</li>
        </ul>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    content: (
      <>
        <p>You must not:</p>
        <ul>
          <li>break the law or infringe anyone&apos;s rights, including copyright and privacy</li>
          <li>upload, link to or submit harmful, abusive or illegal content</li>
          <li>try to see other people&apos;s data, or answers before you are allowed to</li>
          <li>try to manipulate the timer, the grading or the AI</li>
          <li>attack, overload, probe or copy the service, or use automated tools to collect data from it</li>
          <li>pretend to be someone else</li>
        </ul>
      </>
    ),
  },
  {
    id: "content",
    title: "Your content",
    content: (
      <>
        <p>
          You keep any rights you have in what you add, such as assessment instructions, source links and answers. You
          allow us to store, process and display it, and to share it with the service providers named in our Privacy
          Policy, only as needed to run, secure and support <SiteName />.
        </p>
        <p>
          Only link to material you have the right to use. We, or our licensors, own the <SiteName /> software, name and
          design.
        </p>
      </>
    ),
  },
  {
    id: "other-services",
    title: "Your own AI key and other services",
    content: (
      <p>
        You may be able to save your own Google Gemini API key. If you do, you are responsible for that key, for any
        charges from Google, and for following Google&apos;s terms. <SiteName /> also depends on services run by other
        companies, and we are not responsible for services we do not control.
      </p>
    ),
  },
  {
    id: "availability",
    title: "Changes and availability",
    content: (
      <p>
        We may change, pause or stop parts of the service, and we cannot promise that it will always be available or free
        of errors. If a technical problem affects your exam, tell your instructor as soon as you can.
      </p>
    ),
  },
  {
    id: "ending",
    title: "Ending your use",
    content: (
      <p>
        You can stop using <SiteName /> at any time and ask for your account to be deleted, as the Privacy Policy explains. We may stop or remove an
        account that breaks these Terms, puts others at risk, or must be removed by law. Where reasonable, we will tell
        you first and explain why.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Disclaimers and liability",
    content: (
      <>
        <p>
          As far as the law allows, <SiteName /> is provided &quot;as is&quot; and &quot;as available&quot;, without
          warranties of any kind, and we are not liable for indirect or consequential losses, or for lost profits, data
          or opportunities.
        </p>
        <p>
          Nothing in these Terms removes liability or consumer rights that the law does not allow us to limit, including
          liability for fraud.
        </p>
      </>
    ),
  },
  {
    id: "law",
    title: "Governing law",
    content: (
      <p>
        These Terms are governed by the laws of Pakistan, and the courts of Pakistan will decide any dispute. If you live
        elsewhere, you keep any mandatory protections your local law gives you. Please contact us first so that we can try
        to settle the matter informally.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to these Terms and contact",
    content: (
      <>
        <p>
          We may update these Terms and will change the date at the top when we do. If a change is important, we will give
          reasonable notice in the service or by email before it applies.
        </p>
        <p>For questions about these Terms, email <SupportEmailLink />.</p>
      </>
    ),
  },
];

export default function TermsOfService() {
  return <LegalPage title="Terms of Service" summary={summary} sections={sections} other={{ href: "/privacy", label: "Privacy Policy" }} />;
}
