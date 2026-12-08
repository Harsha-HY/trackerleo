import { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { FeaturesSection } from './components/FeaturesSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { ProductPreviewSection } from './components/ProductPreviewSection';
import { WhyLeoAxisSection } from './components/WhyLeoAxisSection';
import { FinalCtaAndFooter } from './components/FinalCtaAndFooter';
import { GetStartedModal } from './components/GetStartedModal';
import { DashboardLoginGate } from './components/dashboard/DashboardLoginGate';
import { DashboardWorkspace } from './components/dashboard/DashboardWorkspace';
import { LeadsProvider } from './context/LeadsContext';
import { SettingsProvider } from './context/SettingsContext';
import { checkBackendHealth } from './services/businessSearchApi';

function isDashboardPath() {
  return (
    window.location.pathname.startsWith('/dashboard') ||
    window.location.hash.startsWith('#/dashboard')
  );
}

export function App() {
  const [modalOpen, setModalOpen] = useState(false);
  const [view, setView] = useState<'landing' | 'dashboard'>(() =>
    isDashboardPath() ? 'dashboard' : 'landing'
  );

  useEffect(() => {
    void checkBackendHealth();
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setView(isDashboardPath() ? 'dashboard' : 'landing');
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onPopState);
    };
  }, []);

  const navigateTo = (target: 'landing' | 'dashboard') => {
    setView(target);
    const nextPath = target === 'dashboard' ? '/dashboard' : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <MotionConfig reducedMotion="user">
      <SettingsProvider>
        <LeadsProvider>
          {view === 'dashboard' ? (
            <DashboardLoginGate onBackToLanding={() => navigateTo('landing')}>
              <DashboardWorkspace onExitDashboard={() => navigateTo('landing')} />
            </DashboardLoginGate>
          ) : (
            <div className="min-h-screen flex flex-col bg-[#f1f1f1] text-[#0d0d0d]">
              <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:rounded-full focus:bg-[#0099ff] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
              >
                Skip to main content
              </a>

              <Navbar
                onGetStarted={() => navigateTo('dashboard')}
                onOpenDashboard={() => navigateTo('dashboard')}
              />

              <main id="main-content" className="flex-1">
                <HeroSection />
                <FeaturesSection />
                <HowItWorksSection />
                <ProductPreviewSection />
                <WhyLeoAxisSection />
              </main>

              <FinalCtaAndFooter onGetStarted={() => navigateTo('dashboard')} />

              <GetStartedModal open={modalOpen} onClose={() => setModalOpen(false)} />
            </div>
          )}
        </LeadsProvider>
      </SettingsProvider>
    </MotionConfig>
  );
}

export default App;
