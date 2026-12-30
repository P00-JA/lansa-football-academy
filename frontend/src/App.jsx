import React from 'react';
import { Routes, Route, Link, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import { PageHeader } from './components/ui';
import Home from './pages/Home';
import About from './pages/About';
import Career from './pages/Career';
import Registration from './pages/Registration';
import Matches from './pages/Matches';
import Gallery from './pages/Gallery';
import Coaches from './pages/Coaches';
import Login from './pages/Login';
import Membership from './pages/Membership';
import Enquire from './pages/Enquire';
import Enrol from './pages/Enrol';
import Dashboard from './pages/Dashboard';
import ForgotPassword from './pages/ForgotPassword';
import Admin from './pages/Admin';
import Privacy from './pages/Privacy';
import CoachTools from './pages/Coach';

function NotFound() {
  return (
    <>
      <PageHeader kicker="404" title={<>Offside. <span className="gold">Page not found.</span></>} />
      <section className="section"><div className="wrap center-row"><Link className="btn btn-gold btn-lg" to="/">Back to home</Link></div></section>
    </>
  );
}

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/career" element={<Career />} />
        <Route path="/registration" element={<Registration />} />
        <Route path="/matches" element={<Matches />} />
        <Route path="/gallery" element={<Gallery />} />
        <Route path="/coaches" element={<Coaches />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/login" element={<Login />} />
        <Route path="/enquire" element={<Enquire />} />
        <Route path="/signup" element={<Navigate to="/enquire" replace />} />
        <Route path="/enrol/:token" element={<Enrol />} />
        <Route path="/membership" element={<Membership />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/coach" element={<CoachTools />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  );
}
