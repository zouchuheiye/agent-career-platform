import type { JSX } from 'react'

export function Logo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M6.5 17.5a4 4 0 0 1 .4-7.98A5 5 0 0 1 17 9.5a3.5 3.5 0 0 1-.5 8" />
      <path d="M13 13l3 3M16 13l-3 3" />
      <path d="M9 12.5l2 2" />
    </svg>
  )
}


const paths: Record<string, JSX.Element> = {
  requirements: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  rag: <><ellipse cx="12" cy="6" rx="8" ry="3" /><path d="M4 6v6c0 1.66 3.58 3 8 3s8-1.34 8-3V6" /><path d="M4 12v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" /><circle cx="12" cy="6" r="1" fill="currentColor" stroke="none" /></>,
  tools: <><path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L4 16.8 7.2 20l5.3-5.3a4 4 0 0 0 5.2-5.4l-2.3 2.3-2.2-.6-.6-2.2 2.3-2.3z" /></>,
  graph: <><circle cx="5" cy="6" r="2.4" /><circle cx="19" cy="6" r="2.4" /><circle cx="12" cy="18" r="2.4" /><path d="M6.8 7.4 10.4 16M17.2 7.4 13.6 16M7 6h10" /></>,
  memory: <><path d="M12 5a3 3 0 0 0-3 3 3 3 0 0 0-1 5.8V17a2 2 0 0 0 4 0v-1h2v1a2 2 0 0 0 4 0v-3.2A3 3 0 0 0 15 8a3 3 0 0 0-3-3z" /><path d="M9 11h.01M15 11h.01" /></>,
  ship: <><path d="M4 14a8 8 0 0 1 16 0" /><path d="M12 4v10" /><path d="M9 9l3-3 3 3" /><circle cx="12" cy="18" r="1.4" fill="currentColor" stroke="none" /></>,
  resume: <><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4" /><path d="M9.5 12h5M9.5 15h5M9.5 9h2" /></>,
}

export function DayIcon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {paths[name] ?? paths.requirements}
    </svg>
  )
}

export function HeroArt() {
  return (
    <svg viewBox="0 0 420 400" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3B82F6" /><stop offset="1" stopColor="#7C3AED" />
        </linearGradient>
        <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eff6ff" /><stop offset="1" stopColor="#eef2ff" />
        </linearGradient>
      </defs>
      <rect x="40" y="48" width="340" height="300" rx="22" fill="url(#g2)" stroke="#dbe7ff" />
      <circle cx="80" cy="92" r="5" fill="#22d3ee" /><circle cx="110" cy="92" r="5" fill="#6366f1" opacity=".5" />
      <rect x="64" y="120" width="292" height="14" rx="7" fill="#dbe7ff" />
      <rect x="64" y="146" width="200" height="10" rx="5" fill="#e6ecf3" />
      {/* node network */}
      <line x1="120" y1="220" x2="210" y2="180" stroke="url(#g1)" strokeWidth="2" />
      <line x1="210" y1="180" x2="300" y2="220" stroke="url(#g1)" strokeWidth="2" />
      <line x1="120" y1="220" x2="210" y2="270" stroke="url(#g1)" strokeWidth="2" />
      <line x1="300" y1="220" x2="210" y2="270" stroke="url(#g1)" strokeWidth="2" />
      <line x1="210" y1="180" x2="210" y2="270" stroke="url(#g1)" strokeWidth="2" />
      <circle cx="120" cy="220" r="16" fill="#fff" stroke="url(#g1)" strokeWidth="3" />
      <circle cx="300" cy="220" r="16" fill="#fff" stroke="url(#g1)" strokeWidth="3" />
      <circle cx="210" cy="180" r="18" fill="url(#g1)" />
      <circle cx="210" cy="270" r="18" fill="url(#g1)" />
      <text x="120" y="224" fontSize="11" fontWeight="700" fill="#7C3AED" textAnchor="middle">RAG</text>
      <text x="300" y="224" fontSize="11" fontWeight="700" fill="#7C3AED" textAnchor="middle">API</text>
      <text x="210" y="184" fontSize="11" fontWeight="700" fill="#fff" textAnchor="middle">Agent</text>
      <text x="210" y="274" fontSize="10" fontWeight="700" fill="#fff" textAnchor="middle">Memory</text>
      <rect x="64" y="312" width="120" height="20" rx="10" fill="#eef2ff" />
      <text x="124" y="326" fontSize="11" fontWeight="800" fill="#1E3A8A" textAnchor="middle">算力 UNLOCKED</text>
    </svg>
  )
}
