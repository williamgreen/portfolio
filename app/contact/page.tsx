"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import PageShell from "@/components/site/page-shell";
import PageTitle from "@/components/site/page-title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

// The form's fields: quiet grey wells, no borders
const FIELD =
  "rounded-xl border-0 bg-neutral-100 text-[14px] shadow-none placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-neutral-300 focus-visible:ring-offset-0 dark:bg-neutral-900";

declare global {
  interface Window {
    grecaptcha: any;
  }
}

export default function ContactPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<
    "idle" | "success" | "error"
  >("idle");
  const recaptchaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = "Will Green · Contact";

    // Render reCAPTCHA after component mounts
    const renderRecaptcha = () => {
      if (window.grecaptcha && recaptchaRef.current) {
        try {
          // Clear any existing content first
          recaptchaRef.current.innerHTML = "";

          window.grecaptcha.render(recaptchaRef.current, {
            sitekey: "6Le_66QrAAAAAC7G2UEGdWnaqZDq9EjBHoL8foNB",
            theme: "light",
            size: "normal",
          });
          console.log("reCAPTCHA rendered successfully");
        } catch (error) {
          console.error("Error rendering reCAPTCHA:", error);
        }
      }
    };

    // Wait for grecaptcha to be ready
    if (window.grecaptcha) {
      window.grecaptcha.ready(renderRecaptcha);
    } else {
      // Poll for grecaptcha
      const checkForGrecaptcha = () => {
        if (window.grecaptcha) {
          window.grecaptcha.ready(renderRecaptcha);
        } else {
          setTimeout(checkForGrecaptcha, 100);
        }
      };
      checkForGrecaptcha();
    }
  }, []);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    // Check if reCAPTCHA was completed (same validation as working button)
    const recaptchaResponse = (window as any).grecaptcha?.getResponse();
    if (!recaptchaResponse) {
      e.preventDefault();
      alert("Please complete the reCAPTCHA verification");
      return;
    }

    // Replicate exactly what the working "Submit Real Form" button did
    e.preventDefault();
    setIsSubmitting(true);

    // Submit directly like the working button
    const form = e.currentTarget;
    form.onsubmit = null; // Remove this handler
    form.submit(); // Direct submission to Formspark
  };

  return (
    <PageShell>
      <PageTitle title="Get in touch">
        Occasionally available for freelance work. Send a message, or{" "}
        <Link
          href="https://calendly.com/willgreen/15min?back=1"
          target="_blank"
          rel="noopener noreferrer"
          className="link"
        >
          book a call
        </Link>
        .
      </PageTitle>

      <form
        action="https://submit-form.com/qlcXz9id"
        method="POST"
        onSubmit={handleSubmit}
        className="reveal mt-10 max-w-[560px] space-y-3 [--i:2]"
      >
        {submitStatus === "success" && (
          <div className="rounded-xl bg-neutral-100 p-4 text-foreground">
            Thank you. Your message has been sent.
          </div>
        )}
        {submitStatus === "error" && (
          <div className="rounded-xl bg-red-50 p-4 text-red-800">
            Sorry, something went wrong sending your message. Please try again.
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input type="text" name="name" placeholder="Name" required className={FIELD} disabled={isSubmitting} />
          <Input type="email" name="email" placeholder="Email" required className={FIELD} disabled={isSubmitting} />
        </div>

        <Textarea
          name="message"
          placeholder="Message"
          required
          rows={7}
          className={`${FIELD} resize-none py-3`}
          disabled={isSubmitting}
        />

        <div ref={recaptchaRef} style={{ minHeight: "78px" }}></div>

        <div className="flex items-center justify-between gap-4 pt-1">
          <span className="text-[13px] text-muted-foreground">Average reply in 12 hours</span>
          <Button
            type="submit"
            className="h-9 rounded-full bg-foreground px-5 text-[14px] text-background hover:bg-neutral-700"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Sending…" : "Send"}
          </Button>
        </div>
      </form>
    </PageShell>
  );
}
