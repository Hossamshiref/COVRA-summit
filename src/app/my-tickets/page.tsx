import EmailForm from "./EmailForm";
import Recovery from "./Recovery";

export const dynamic = "force-dynamic";
export default function Page() {
  const sms = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_VERIFY_SERVICE_SID);
  return sms ? <Recovery emailForm={<EmailForm />} /> : <EmailForm />;
}
