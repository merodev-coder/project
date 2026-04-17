import { useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import gsap from 'gsap';
import Sidebar from '@/components/Sidebar';

export default function MainLayout() {
  const location = useLocation();
  const outletRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = outletRef.current;
    if (!root) return;

    const ctx = gsap.context(() => {
      const items = root.querySelectorAll('[data-aegis-stagger]');
      if (!items.length) {
        gsap.fromTo(
          root,
          { opacity: 0.85, y: 8 },
          { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }
        );
        return;
      }
      gsap.fromTo(
        items,
        { opacity: 0, y: 22 },
        {
          opacity: 1,
          y: 0,
          duration: 0.5,
          stagger: 0.07,
          ease: 'power3.out',
          clearProps: 'transform',
        }
      );
    }, root);

    return () => ctx.revert();
  }, [location.pathname]);

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#050505] font-sans text-[#f4f6fb]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#00d4c3]/[0.04] via-transparent to-[#ff3b30]/[0.03]" />
        <div className="absolute top-[18%] left-[12%] h-2 w-2 rounded-full bg-[#00d4c3]/35 animate-pulse" />
        <div className="absolute top-[42%] left-[8%] h-1.5 w-1.5 rounded-full bg-[#ff3b30]/25 animate-pulse" />
        <div className="absolute bottom-[28%] right-[18%] h-1.5 w-1.5 rounded-full bg-[#00d4c3]/25 animate-pulse" />
        <div className="absolute top-[55%] right-[10%] h-2 w-2 rounded-full bg-[#ff3b30]/20 animate-pulse" />
        <div
          className="absolute top-1/2 left-1/2 h-[min(90vw,720px)] w-[min(90vw,720px)] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40"
          style={{
            background: 'radial-gradient(circle, rgba(0,212,195,0.08) 0%, transparent 62%)',
          }}
        />
      </div>

      <div className="relative z-10 flex min-h-screen">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col lg:pl-72 xl:pl-[300px]">
          <main className="flex-1 overflow-auto px-5 py-6 lg:px-8">
            <div ref={outletRef} className="min-h-[50vh]">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
