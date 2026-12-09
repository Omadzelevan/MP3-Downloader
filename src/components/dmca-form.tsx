'use client';

import { AlertCircle, CheckCircle2, Loader2, Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { isErrorCode, type ErrorCode } from '@/lib/error-codes';

interface DmcaResponse {
  ok: true;
  reference: string;
}

type FormError = ErrorCode | 'NETWORK_ERROR' | 'UNKNOWN';

export function DmcaForm({ contactEmail }: { contactEmail: string | null }) {
  const t = useTranslations('dmca');
  const errorsT = useTranslations('errors');
  const formId = useId();
  const [submitting, setSubmitting] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [error, setError] = useState<FormError | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const payload = {
      name: String(data.get('name') ?? ''),
      email: String(data.get('email') ?? ''),
      organization: String(data.get('organization') ?? ''),
      url: String(data.get('url') ?? ''),
      rights: String(data.get('rights') ?? ''),
      details: String(data.get('details') ?? ''),
      goodFaith: data.get('goodFaith') === 'on',
      accuracy: data.get('accuracy') === 'on',
      signature: String(data.get('signature') ?? ''),
      website: String(data.get('website') ?? '')
    };

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/dmca', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        cache: 'no-store'
      });
      const body = (await response.json().catch(() => null)) as
        | DmcaResponse
        | { error?: { code?: string } }
        | null;

      if (!response.ok) {
        const code = (body as { error?: { code?: string } } | null)?.error?.code;
        setError(code && isErrorCode(code) ? code : 'UNKNOWN');
        return;
      }

      const success = body as DmcaResponse;
      setReference(success.reference);
      form.reset();
    } catch {
      setError('NETWORK_ERROR');
    } finally {
      setSubmitting(false);
    }
  }

  const errorText =
    error === 'NETWORK_ERROR'
      ? errorsT('NETWORK_ERROR')
      : error && isErrorCode(error)
        ? errorsT(error)
        : errorsT('UNKNOWN');

  if (reference) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100"
      >
        <h3 className="flex items-center gap-2 text-lg font-bold">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          {t('successTitle')}
        </h3>
        <p className="mt-2 text-sm leading-6">{t('successText', { reference })}</p>
        {contactEmail ? (
          <p className="mt-2 text-sm">
            {t('emailContact', { email: contactEmail })}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4" aria-labelledby={`${formId}-title`}>
      <div>
        <h3 id={`${formId}-title`} className="text-lg font-bold text-slate-950 dark:text-white">
          {t('formTitle')}
        </h3>
        <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
          {t('formSubtitle')}
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {errorText}
            {contactEmail ? ` ${t('error', { email: contactEmail })}` : ''}
          </span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${formId}-name`} className="label">
            {t('name')}
          </label>
          <input
            id={`${formId}-name`}
            name="name"
            required
            minLength={2}
            maxLength={120}
            autoComplete="name"
            className="input"
            disabled={submitting}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-email`} className="label">
            {t('email')}
          </label>
          <input
            id={`${formId}-email`}
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            className="input"
            disabled={submitting}
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${formId}-organization`} className="label">
          {t('organization')}
        </label>
        <input
          id={`${formId}-organization`}
          name="organization"
          maxLength={200}
          autoComplete="organization"
          className="input"
          disabled={submitting}
        />
      </div>

      <div>
        <label htmlFor={`${formId}-url`} className="label">
          {t('url')}
        </label>
        <input
          id={`${formId}-url`}
          name="url"
          type="url"
          required
          maxLength={2000}
          placeholder="https://"
          className="input"
          disabled={submitting}
        />
      </div>

      <div>
        <label htmlFor={`${formId}-rights`} className="label">
          {t('rights')}
        </label>
        <textarea
          id={`${formId}-rights`}
          name="rights"
          required
          minLength={20}
          maxLength={5000}
          rows={4}
          aria-describedby={`${formId}-rights-help`}
          className="input resize-y"
          disabled={submitting}
        />
        <p id={`${formId}-rights-help`} className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {t('rightsHelp')}
        </p>
      </div>

      <div>
        <label htmlFor={`${formId}-details`} className="label">
          {t('details')}
        </label>
        <textarea
          id={`${formId}-details`}
          name="details"
          maxLength={5000}
          rows={3}
          className="input resize-y"
          disabled={submitting}
        />
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
        <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            name="goodFaith"
            required
            className="mt-1 h-4 w-4 shrink-0 accent-cyan-600"
            disabled={submitting}
          />
          <span>{t('goodFaith')}</span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            name="accuracy"
            required
            className="mt-1 h-4 w-4 shrink-0 accent-cyan-600"
            disabled={submitting}
          />
          <span>{t('accuracy')}</span>
        </label>
      </div>

      <div>
        <label htmlFor={`${formId}-signature`} className="label">
          {t('signature')}
        </label>
        <input
          id={`${formId}-signature`}
          name="signature"
          required
          minLength={2}
          maxLength={120}
          className="input"
          disabled={submitting}
        />
      </div>

      <div className="hidden" aria-hidden="true">
        <label htmlFor={`${formId}-website`}>Website</label>
        <input
          id={`${formId}-website`}
          name="website"
          tabIndex={-1}
          autoComplete="off"
          maxLength={0}
        />
      </div>

      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={submitting}>
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Send className="h-4 w-4" aria-hidden="true" />
        )}
        {submitting ? t('submitting') : t('submit')}
      </button>

      <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">{t('privacyNote')}</p>
    </form>
  );
}
