'use client';

import React, { useState } from 'react';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

export default function ContactPage() {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [org, setOrg] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      toast({ title: 'Please fill required fields', variant: 'error' });
      return;
    }
    setSubmitted(true);
    toast({
      title: 'Inquiry recorded',
      description: 'Reach our team directly at sustainability@ecotrack.io for institutional onboarding.',
      variant: 'success',
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface-canvas">
      <PublicNavbar />
      <main className="mx-auto max-w-4xl flex-1 px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Contact</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-ink">
          Partner with EcoTrack for your campus or municipality
        </h1>

        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
          <div className="space-y-4 text-sm text-ink-secondary">
            <div>
              <p className="font-semibold text-ink">Institutional Onboarding</p>
              <p>sustainability@ecotrack.io</p>
            </div>
            <div>
              <p className="font-semibold text-ink">Waste Partner Network</p>
              <p>partners@ecotrack.io</p>
            </div>
            <div>
              <p className="font-semibold text-ink">Deployment Support</p>
              <p>Bengaluru & Pune Sustainability Hubs, India</p>
            </div>
          </div>

          <Card className="md:col-span-2">
            <CardContent className="p-6">
              {submitted ? (
                <div className="space-y-3 py-6 text-center">
                  <p className="text-lg font-semibold text-emerald-800">Thank you for reaching out</p>
                  <p className="text-sm text-ink-secondary">
                    Your inquiry from <strong>{org || email}</strong> has been prepared. You can
                    also write directly to <strong>sustainability@ecotrack.io</strong>.
                  </p>
                  <Button variant="outline" onClick={() => setSubmitted(false)}>
                    Send Another Message
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-ink">Full Name *</label>
                      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Dr. Ananya Sen" />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-ink">Work Email *</label>
                      <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="dean@campus.edu" />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink">Institution / Organization</label>
                    <Input value={org} onChange={(e) => setOrg(e.target.value)} placeholder="Green Valley Institute of Technology" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink">How can EcoTrack help? *</label>
                    <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Tell us about your campus waste goals..." />
                  </div>
                  <Button type="submit">Submit Inquiry</Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
