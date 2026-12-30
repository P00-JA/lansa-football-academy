import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X, Phone, Mail, MessageCircle, ArrowUpRight, House, CalendarDays, Plus, Images, UserRound } from 'lucide-react';
import crest from '../assets/crest.png';
import { NAV } from '../data';
import { Instagram, Youtube } from './ui';
import { getUser } from '../lib/api';
import { useAcademy } from '../lib/academy';

function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  return (
    <header className={`nav ${scrolled ? 'is-scrolled' : ''} ${open ? 'is-open' : ''}`}>
      <Link to="/" className="brand" aria-label="Lansa Football Academy — home">
        <img src={crest} alt="" />
        <span className="brand-text">
          <b>Lansa</b>
          <small>Football Academy</small>
        </span>
      </Link>

      <nav className="navlinks" aria-label="Main">
        {NAV.map(([label, to], i) => (
          <NavLink key={to} to={to} end={to === '/'} style={{ '--i': i }}>
            <span className="navlinks-n">{String(i + 1).padStart(2, '0')}</span>
            {label}
          </NavLink>
        ))}
        <NavLink className="btn btn-gold nav-login" to={getUser() ? '/dashboard' : '/login'}>{getUser() ? 'My account' : 'Log in'}</NavLink>
      </nav>

      <button
        className="menu-btn"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? 'Close menu' : 'Open menu'}
      >
        {open ? <X /> : <Menu />}
      </button>
    </header>
  );
}

function Footer() {
  const ACADEMY = useAcademy();
  const year = new Date().getFullYear();
  return (
    <footer className="footer">
      <div className="footer-motto" aria-hidden="true">
        <span>Train.</span><span>Believe.</span><span className="gold">Achieve.</span>
      </div>
      <div className="footer-grid">
        <div className="footer-brand">
          <img src={crest} alt="Lansa Football Academy crest" />
          <p>A football development academy for players aged 4 to 19+. Established 2024.</p>
        </div>
        <div>
          <h4>Academy</h4>
          <Link to="/about">About</Link>
          <Link to="/registration">Registration</Link>
          <Link to="/matches">Matches</Link>
          <Link to="/coaches">Coaches</Link>
          <Link to="/career">Career</Link>
        </div>
        <div>
          <h4>Get in touch</h4>
          <a href={`tel:${ACADEMY.phone}`}><Phone size={16} /> {ACADEMY.phoneDisplay}</a>
          <a href={ACADEMY.whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp us</a>
          {ACADEMY.email && <a href={`mailto:${ACADEMY.email}`}><Mail size={16} /> Email us</a>}
          {ACADEMY.instagram && <a href={ACADEMY.instagram} target="_blank" rel="noreferrer"><Instagram size={16} /> Instagram</a>}
          {ACADEMY.youtube && <a href={ACADEMY.youtube} target="_blank" rel="noreferrer"><Youtube size={16} /> YouTube</a>}
        </div>
        <div className="footer-cta">
          <h4>First session</h4>
          <p>Trials are free. Come and see how we train.</p>
          <Link className="btn btn-gold" to="/enquire">Book a trial <ArrowUpRight size={18} /></Link>
        </div>
      </div>
      <div className="footer-base">
        <span>© {year} Lansa Football Academy</span>
        <Link to="/privacy">Privacy</Link>
        <span>Est. 2024</span>
      </div>
    </footer>
  );
}

/** App-style tab bar, shown on phones only. */
function TabBar() {
  useLocation(); // re-render on navigation so the login state below stays current
  const loggedIn = !!getUser();
  const tabs = [
    ['/', 'Home', House],
    ['/matches', 'Matches', CalendarDays],
    ['/registration', 'Join', Plus],
    ['/gallery', 'Gallery', Images],
    loggedIn ? ['/dashboard', 'Me', UserRound] : ['/login', 'Login', UserRound],
  ];
  return (
    <nav className="tabbar" aria-label="Quick links">
      {tabs.map(([to, label, Icon]) => (
        <NavLink key={to} to={to} end={to === '/'} className={label === 'Join' ? 'tab tab-join' : 'tab'}>
          <span className="tab-icon"><Icon size={label === 'Join' ? 26 : 22} strokeWidth={label === 'Join' ? 2.6 : 2} /></span>
          <span className="tab-label">{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export default function Layout({ children }) {
  return (
    <div className="app">
      <a className="skip" href="#main">Skip to content</a>
      <Nav />
      <main id="main">{children}</main>
      <Footer />
      <TabBar />
    </div>
  );
}
