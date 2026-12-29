import React, { useState } from 'react';
import { CheckCircle2, Loader2, Mail, MapPin, Send } from 'lucide-react';
import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { MarketingHeader } from '../components/MarketingHeader';
import { MarketingFooter } from '../components/MarketingFooter';
import { db } from '../lib/firebase';
import { useToast } from '../context/ToastContext';

export function ContactPage() {
  const { notify } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (
      name.trim().length < 2 ||
      !email.includes('@') ||
      subject.trim().length < 3 ||
      message.trim().length < 10
    ) {
      setError('Please complete all required fields (message must be at least 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          organization: organization.trim() || undefined,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit inquiry.');

      // Best-effort Firestore write for admin inbox
      try {
        const msgId = `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const msgRef = doc(collection(db, 'contact_messages'), msgId);
        await setDoc(msgRef, {
          name: name.trim().slice(0, 100),
          email: email.trim().slice(0, 160),
          ...(organization.trim() ? { organization: organization.trim().slice(0, 120) } : {}),
          subject: subject.trim().slice(0, 160),
          message: message.trim().slice(0, 2000),
          createdAt: serverTimestamp(),
        });
      } catch {
        // Already confirmed by server endpoint
      }

      setSubmittedRef(data.referenceId);
      notify('Inquiry received', `Reference ID: ${data.referenceId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080D18] text-[#F4F7FC]">
      <MarketingHeader />

      <main className="mx-auto max-w-5xl px-5 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium tracking-[0.06em] text-[#39D5F2]">
              Contact & Support
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-[-0.025em] text-[#F4F7FC] sm:text-4xl">
              Partner with ECHOS Technologies
            </h1>
            <p className="mt-4 max-w-[42ch] text-sm leading-relaxed text-[#91A0B8]">
              Questions about urban intelligence workflows, institutional pilots, or
              reporting feedback? Reach our team using the form.
            </p>

            <div className="mt-8 space-y-5 border-t border-slate-400/14 pt-7 text-sm text-[#91A0B8]">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#438BFF]" />
                <div>
                  <p className="font-medium text-[#F4F7FC]">Demonstration Region</p>
                  <p className="text-xs mt-0.5">Hyderabad, Telangana, India</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#438BFF]" />
                <div>
                  <p className="font-medium text-[#F4F7FC]">Platform Support</p>
                  <p className="text-xs mt-0.5">support@echos-prototype.example</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            {submittedRef ? (
              <div className="rounded-xl border border-[#32C98B]/30 bg-[#0D1525] p-8 text-center">
                <CheckCircle2 className="mx-auto h-9 w-9 text-[#32C98B]" />
                <h2 className="mt-4 text-lg font-semibold text-[#F4F7FC]">Message Registered</h2>
                <p className="mt-2 text-sm text-[#91A0B8]">
                  Thank you for contacting ECHOS Technologies. Your inquiry reference is{' '}
                  <span className="font-[var(--font-mono)] text-[#F4F7FC]">{submittedRef}</span>.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedRef(null);
                    setName('');
                    setEmail('');
                    setOrganization('');
                    setSubject('');
                    setMessage('');
                  }}
                  className="mt-6 h-10 rounded-lg border border-slate-400/20 px-5 text-sm font-medium text-[#F4F7FC] transition-colors hover:bg-[#162238]"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="space-y-5 rounded-xl border border-slate-400/14 bg-[#0D1525] p-6 sm:p-8"
              >
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block text-xs font-medium text-[#91A0B8]"
                    >
                      Full Name *
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      placeholder="Your name"
                      className="echos-input mt-1.5 h-10 w-full px-3.5 text-sm placeholder:text-[#91A0B8]/60"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-email"
                      className="block text-xs font-medium text-[#91A0B8]"
                    >
                      Email Address *
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      placeholder="you@organization.org"
                      className="echos-input mt-1.5 h-10 w-full px-3.5 text-sm placeholder:text-[#91A0B8]/60"
                    />
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-org"
                      className="block text-xs font-medium text-[#91A0B8]"
                    >
                      Organization
                    </label>
                    <input
                      id="contact-org"
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Optional"
                      className="echos-input mt-1.5 h-10 w-full px-3.5 text-sm placeholder:text-[#91A0B8]/60"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-subject"
                      className="block text-xs font-medium text-[#91A0B8]"
                    >
                      Subject *
                    </label>
                    <input
                      id="contact-subject"
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      required
                      placeholder="Pilot inquiry or feedback"
                      className="echos-input mt-1.5 h-10 w-full px-3.5 text-sm placeholder:text-[#91A0B8]/60"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-xs font-medium text-[#91A0B8]"
                  >
                    Message *
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    required
                    placeholder="Tell us how you would like to use ECHOS..."
                    className="echos-input mt-1.5 w-full px-3.5 py-2.5 text-sm placeholder:text-[#91A0B8]/60"
                  />
                </div>

                {error && (
                  <p className="rounded-lg border border-[#F06B75]/30 bg-[#F06B75]/10 px-3 py-2 text-xs text-[#F06B75]">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#438BFF] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#3577E6] disabled:opacity-60 sm:w-auto"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {submitting ? 'Sending...' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
