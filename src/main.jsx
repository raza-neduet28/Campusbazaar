import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/open-sans';
import './index.css';
import App from './App';
import { isSupabaseConfigured } from './lib/supabase';

function Code({ children }) {
  return (
    <code className="rounded-lg bg-ink-900 px-2 py-1 font-mono text-[12px] font-semibold text-saffron-200">
      {children}
    </code>
  );
}

/**
 * Friendly setup screen shown when the Supabase environment variables are
 * missing, so the project never boots into a broken white page.
 */
function SetupRequired() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-cream-100 px-4 py-10">
      <div className="w-full max-w-xl rounded-[1.75rem] border border-ink-100 bg-white p-6 shadow-card sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-700 text-lg font-extrabold text-white shadow-sm">
            CB
          </span>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-600">
              CampusBazaar
            </p>
            <h1 className="text-xl font-extrabold tracking-tight text-ink-900">
              One step before launch
            </h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-6 text-ink-500">
          CampusBazaar is ready, but it needs your Supabase project keys to sign students in
          and load listings. Add them once and the whole app comes online.
        </p>

        <ol className="mt-5 space-y-3 text-sm leading-6 text-ink-700">
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-extrabold text-brand-700">
              1
            </span>
            <span>
              In the project folder, copy <Code>.env.example</Code> to a new file called{' '}
              <Code>.env.local</Code>.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-extrabold text-brand-700">
              2
            </span>
            <span>
              In your Supabase dashboard open <strong>Project Settings → API</strong> and
              paste the <Code>Project URL</Code> and <Code>anon public</Code> key into{' '}
              <Code>VITE_SUPABASE_URL</Code> and <Code>VITE_SUPABASE_ANON_KEY</Code>.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-extrabold text-brand-700">
              3
            </span>
            <span>
              Run <Code>supabase/schema.sql</Code> and then <Code>supabase/seed.sql</Code> in
              the Supabase SQL editor, restart <Code>npm run dev</Code>, and refresh this page.
            </span>
          </li>
        </ol>

        <p className="mt-6 rounded-2xl bg-cream-100 px-4 py-3 text-xs leading-5 text-ink-500">
          Full step-by-step instructions — including demo accounts and deploying to Vercel or
          Netlify — are in <Code>README.md</Code>.
        </p>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isSupabaseConfigured ? <App /> : <SetupRequired />}
  </StrictMode>,
);
