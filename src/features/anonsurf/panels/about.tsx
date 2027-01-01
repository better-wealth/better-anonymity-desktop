import { ExternalLink, Globe, Shield, Wrench } from 'lucide-react';

export function AboutPanel() {
  const links = [
    { label: 'Original Project', href: 'https://github.com/Und3rf10w/kali-anonsurf', icon: <ExternalLink size={16} /> },
    { label: 'Tor Project', href: 'https://www.torproject.org/', icon: <Globe size={16} /> },
    { label: 'Homebrew', href: 'https://brew.sh/', icon: <Wrench size={16} /> },
    { label: 'EFF', href: 'https://www.eff.org/', icon: <Shield size={16} /> },
  ];
  return (
    <section className="anonsurf-about-screen">
      <div className="anonsurf-about-hero-icon"><Shield size={42} /></div>
      <h2>About macOS Anonsurf</h2>
      <p>
        This project is a conceptual port of the famous kali-anonsurf tool for the macOS environment. It
        aims to provide a similar "one-click" experience for total system anonymity using Tor.
      </p>
      <div className="anonsurf-about-links">
        {links.map((link) => (
          <a key={link.label} className="secondary-button link-button" href={link.href} target="_blank" rel="noreferrer">
            {link.icon} {link.label}
          </a>
        ))}
      </div>
      <div className="anonsurf-about-divider" />
      <div className="anonsurf-about-footer">© 2026 macOS Anonsurf Dashboard. Use responsibly for privacy and research.</div>
    </section>
  );
}
