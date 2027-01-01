import SiteName from "@/components/SiteName.jsx";
import LegalPage from "./LegalPage.jsx";
import { CompanyName, TimeSetting } from "./SettingText.jsx";
import SupportEmailLink from "./SupportEmailLink.jsx";

const summary = (
  <>
    <p>
      <CompanyName /> (&quot;we&quot;, &quot;us&quot;) operates <SiteName />. This policy explains what
      we collect, why, who receives it and the choices you have.
    </p>
    <ul>
      <li>We use your data to run assessments, not for advertising, and we do not sell it.</li>
      <li>Written answers may be sent to an AI provider for grading, without your name or email address.</li>
      <li>Your instructor and administrators can see your results.</li>
    </ul>
  </>
);

const sections = [
  {
    id: "collect",
    title: "What we collect",
    content: (
      <ul>
        <li><strong>Account details:</strong> your name, email address (if you have one), role, whether your email is verified, and a protected (hashed) form of your password.</li>
        <li><strong>Google sign-in:</strong> if you use it, your name, email address and Google account identifier. We never receive your Google password.</li>
        <li><strong>Student records:</strong> enrollments, attempts, start and finish times, questions, answers, scores and feedback.</li>
        <li><strong>Instructor content:</strong> assessment titles, instructions, settings and links to source material.</li>
        <li><strong>Institute records:</strong> if a school or academy adds you, your role, roll number and classes there.</li>
        <li><strong>Your own AI key:</strong> if you save a Gemini API key, for yourself or for an institute, we store it encrypted.</li>
        <li><strong>Technical data:</strong> your IP address and basic request and error information, used for security and to fix problems.</li>
      </ul>
    ),
  },
  {
    id: "sources",
    title: "Where it comes from",
    content: (
      <p>
        Most of it comes from you or is created as you use the service. An instructor or administrator may also give us your
        name and email address to create your account or enroll you. A school can also register you without an email address: you then sign in with the school&apos;s code and your roll number.
      </p>
    ),
  },
  {
    id: "use",
    title: "Why we use it",
    content: (
      <>
        <ul>
          <li>to create your account, sign you in and send verification and password emails</li>
          <li>to create, deliver, time and grade assessments, and to show results and study recommendations</li>
          <li>to let instructors and administrators manage students and follow progress</li>
          <li>to protect the service from abuse and fix faults</li>
          <li>to meet legal obligations</li>
        </ul>
        <p>
          Where the law requires a legal basis, we rely on providing the service you or your school asked for, our
          legitimate interest in keeping it secure and working, your consent where it is needed, and legal obligations.
        </p>
      </>
    ),
  },
  {
    id: "ai",
    title: "How AI is used",
    content: (
      <>
        <p>
          To write questions, we send an AI provider the instructor&apos;s instructions and content from the linked
          sources. To grade written answers that do not exactly match the expected answer, we send the question, the
          marking guide and your answer. We do not add your name or email address, so please do not write personal
          information in your answers.
        </p>
        <p>
          Depending on how the service is set up, the provider may be Google, OpenAI, Anthropic, Groq, Mistral or DeepSeek.
          Each handles data under its own terms, which may allow it to keep data for a time. If you save your own Gemini
          key, Google&apos;s terms for that key apply.
        </p>
        <p>AI grading can be wrong. You can ask your instructor for a review by a person.</p>
      </>
    ),
  },
  {
    id: "share",
    title: "Who receives it",
    content: (
      <>
        <ul>
          <li><strong>Instructors and administrators</strong> see the student details and results they need for their role. An instructor finds only students they registered or already teach, and sees results only for their own assessments. Someone who already knows your email address can enroll you in their assessment.</li>
          <li><strong>Your institutes</strong>, if a school or academy added you: its owner and admins see your name, email address, roll number, classes and your results in that institute&apos;s assessments. Its teachers see its students, or only those of their own classes. An institute can also allow its teachers to enroll its students in their private assessments. If you have no email address, its owner and admins can also give you a new password. An institute never sees your private assessments or those of another institute.</li>
          <li><strong>AI providers</strong> receive the content described above.</li>
          <li><strong>Google</strong> provides sign-in (Firebase), email delivery (Gmail) and protection against bots (reCAPTCHA).</li>
          <li><strong>Hosting providers</strong> store and run the service for us.</li>
          <li><strong>Authorities or advisers</strong> receive data only when the law requires it or to protect legal rights.</li>
        </ul>
        <p>
          If the service moves to another operator, your data may move with it under the promises in this policy. Some
          providers work outside your country, where privacy laws may differ.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies and browser storage",
    content: (
      <>
        <ul>
          <li><strong>Sign-in cookie:</strong> keeps you signed in for up to <TimeSetting name="sessionHours" unit="hour" />.</li>
          <li><strong>Remembered account cookie:</strong> lets you sign in again with one click for up to <TimeSetting name="rememberDays" unit="day" />. It ends when you sign out or remove the account from the sign-in page.</li>
          <li><strong>Browser storage:</strong> keeps your basic profile, remembered accounts, theme, paper settings and unfinished drafts on your device.</li>
          <li><strong>Google:</strong> reCAPTCHA and Google sign-in may set their own cookies.</li>
        </ul>
        <p>We do not use advertising or analytics cookies.</p>
      </>
    ),
  },
  {
    id: "keep",
    title: "How long we keep it",
    content: (
      <p>
        We keep account and assessment data until you ask us to delete it. An administrator can stop an account, which ends
        access but keeps its data. When you ask us to delete your account, we remove your name, email address, sign-in
        details and saved AI key for good. Exams, answers and results stay without your name, so that the results of a class
        remain correct. Deleting an assessment deletes its attempts and results. We also record which administrator changed
        accounts and settings. Technical logs
        and any backups may last longer, but only as long as needed for security, recovery or legal reasons.
      </p>
    ),
  },
  {
    id: "security",
    title: "How we protect it",
    content: (
      <p>
        Passwords are hashed, saved AI keys are encrypted, sign-in cookies cannot be read by page scripts, and access
        depends on each person&apos;s role. No system is perfectly secure. If a breach puts you at risk, we will tell you and
        the authorities as the law requires.
      </p>
    ),
  },
  {
    id: "rights",
    title: "Your choices and rights",
    content: (
      <>
        <p>
          You can ask to see, correct, export or delete your data, or object to how we use it. You can also withdraw
          consent you have given. Depending on where you live, the law may give you further rights, including the right to
          complain to a data protection authority. To make a request, email <SupportEmailLink />.
        </p>
        <p>We may need to confirm who you are, and may keep data that the law requires or that your school must keep.</p>
      </>
    ),
  },
  {
    id: "children",
    title: "Children",
    content: (
      <p>
        <SiteName /> is not for children under 13. Students under 18 need the agreement of a parent, guardian or school. If
        a younger child has an account, please tell us so that we can close it and remove the child&apos;s personal data.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Changes and contact",
    content: (
      <>
        <p>
          We will change the date at the top when we update this policy, and give reasonable notice in the service or by
          email if a change is important.
        </p>
        <p>
          For a privacy question or request, email <SupportEmailLink />. If your school or instructor manages your account,
          you can also ask them.
        </p>
      </>
    ),
  },
];

export default function PrivacyPolicy() {
  return <LegalPage title="Privacy Policy" summary={summary} sections={sections} other={{ href: "/terms", label: "Terms of Service" }} />;
}
