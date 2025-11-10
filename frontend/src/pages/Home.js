import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

const Home = () => {
  const slides = useMemo(
    () => [
      {
        id: 1,
        title: "Run Your LPG Operations With Clarity",
        subtitle:
          "Orders, delivery, inventory, and analytics in one live dashboard.",
        gradient: "from-indigo-600 via-blue-600 to-cyan-500",
      },
      {
        id: 2,
        title: "Actionable Analytics for Every Shift",
        subtitle:
          "Monitor daily orders, peak windows, and stock health to stay ahead.",
        gradient: "from-emerald-600 via-teal-600 to-sky-500",
      },
      {
        id: 3,
        title: "SaaS Simplicity, Enterprise Control",
        subtitle:
          "Role-based access, alerts, and reliable performance out of the box.",
        gradient: "from-fuchsia-600 via-purple-600 to-violet-500",
      },
    ],
    []
  );

  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    const intervalId = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(intervalId);
  }, [slides.length]);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {/* Local styles for subtle glow (chhay) animations */}
      <style>
        {`
        @keyframes glowPulse {
          0%, 100% { box-shadow: 0 12px 28px rgba(79, 70, 229, 0.22); }
          50% { box-shadow: 0 18px 42px rgba(79, 70, 229, 0.34); }
        }
        @keyframes glowCard {
          0%, 100% { box-shadow: 0 8px 20px rgba(17, 24, 39, 0.06); }
          50% { box-shadow: 0 14px 32px rgba(17, 24, 39, 0.10); }
        }
        .glow-cta { animation: glowPulse 3s ease-in-out infinite; }
        .glow-card { animation: glowCard 5s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .glow-cta, .glow-card { animation: none; }
        }
        `}
      </style>

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <img src="/logo192.png" alt="Purti Cylinder" className="h-8 w-8" />
            <div className="leading-tight">
              <p className="text-sm font-semibold tracking-wide text-indigo-700">
                Cylinder
              </p>
              <p className="text-xs text-gray-500">
                SaaS Operations & Analytics
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/admin/login"
              className="inline-flex items-center rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              Login
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[260px,1fr] lg:gap-8 lg:px-8">
        {/* Sidebar */}
        <aside className="hidden rounded-lg border border-gray-200 bg-white p-4 shadow-sm lg:block">
          <nav className="space-y-1">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
              Quick Links
            </div>
            <a
              href="#features"
              className="block rounded-md px-3 py-2 text-sm hover:bg-gray-50"
            >
              Platform Features
            </a>
            <a
              href="#insights"
              className="block rounded-md px-3 py-2 text-sm hover:bg-gray-50"
            >
              Key Insights
            </a>
            <a
              href="#pricing"
              className="block rounded-md px-3 py-2 text-sm hover:bg-gray-50"
            >
              Pricing
            </a>
            <a
              href="#how-it-works"
              className="block rounded-md px-3 py-2 text-sm hover:bg-gray-50"
            >
              How It Works
            </a>
            <a
              href="#contact"
              className="block rounded-md px-3 py-2 text-sm hover:bg-gray-50"
            >
              Contact
            </a>
          </nav>
          <div className="mt-6 rounded-md bg-indigo-50 p-3 text-xs text-indigo-800">
            Pro tip: Use the Login button above to access the admin dashboard.
          </div>
        </aside>

        {/* Main Content */}
        <main className="space-y-6">
          {/* Slider */}
          <section
            aria-label="Hero"
            className="relative overflow-hidden rounded-2xl"
          >
            {slides.map((slide, index) => (
              <div
                key={slide.id}
                className={`absolute inset-0 transition-opacity duration-700 ${
                  index === currentSlide ? "opacity-100" : "opacity-0"
                }`}
              >
                <div
                  className={`h-64 w-full bg-gradient-to-r ${slide.gradient} p-px sm:h-72 lg:h-80`}
                >
                  <div className="flex h-full w-full items-center justify-between rounded-2xl bg-white/10 px-6 backdrop-blur-sm">
                    <div className="max-w-2xl text-white drop-shadow">
                      <h1 className="text-2xl font-bold sm:text-3xl lg:text-4xl">
                        {slide.title}
                      </h1>
                      <p className="mt-2 text-sm sm:text-base lg:mt-3 lg:text-lg">
                        {slide.subtitle}
                      </p>
                      <div className="mt-4 flex items-center gap-3">
                        <Link
                          to="/admin/login"
                          className="glow-cta inline-flex items-center rounded-md bg-white/90 px-3 py-2 text-sm font-semibold text-gray-900 shadow-sm ring-1 ring-white/40 hover:bg-white"
                        >
                          Get Started
                        </Link>
                        <a
                          href="#features"
                          className="inline-flex items-center rounded-md bg-transparent px-3 py-2 text-sm font-semibold text-white hover:bg-white/10"
                        >
                          Learn More
                        </a>
                      </div>
                    </div>
                    <div className="hidden h-full items-center pr-2 sm:flex">
                      <img
                        src="/PNG/Group 131.png"
                        alt="Dashboard Preview"
                        className="h-40 w-auto rounded-lg shadow-lg ring-1 ring-white/40 lg:h-48"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
            <div className="relative h-64 w-full sm:h-72 lg:h-80" />
            <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-2">
              {slides.map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 w-6 rounded-full ${
                    i === currentSlide ? "bg-white/90" : "bg-white/50"
                  }`}
                />
              ))}
            </div>
          </section>

          {/* KPI Cards */}
          <section
            id="insights"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="glow-card rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium text-gray-500">Orders Today</p>
              <p className="mt-2 text-2xl font-bold">312</p>
              <p className="mt-1 text-xs text-emerald-600">
                +8.2% vs yesterday
              </p>
            </div>
            <div className="glow-card rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium text-gray-500">
                Active Customers
              </p>
              <p className="mt-2 text-2xl font-bold">1,248</p>
              <p className="mt-1 text-xs text-emerald-600">+2.1% this week</p>
            </div>
            <div className="glow-card rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium text-gray-500">
                Avg. Turnaround
              </p>
              <p className="mt-2 text-2xl font-bold">42m</p>
              <p className="mt-1 text-xs text-amber-600">-3m improvement</p>
            </div>
            <div className="glow-card rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium text-gray-500">
                In-Stock Cylinders
              </p>
              <p className="mt-2 text-2xl font-bold">4,920</p>
              <p className="mt-1 text-xs text-gray-500">Updated 5 min ago</p>
            </div>
          </section>

          {/* Feature Grid */}
          <section id="features" className="grid gap-6 lg:grid-cols-3">
            <div className="glow-card rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="text-sm font-semibold text-indigo-700">
                Orders & Delivery
              </div>
              <h3 className="mt-1 text-lg font-bold">
                Plan, assign, and track in real time
              </h3>
              <p className="mt-2 text-sm text-gray-600">
                View incoming orders, prioritize urgent requests, and get
                delivery status updates with live agent locations.
              </p>
              <div className="mt-4 rounded-lg bg-indigo-50 p-4 text-xs text-indigo-800">
                Example: Auto-group nearby deliveries to optimize routes.
              </div>
            </div>
            <div className="glow-card rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="text-sm font-semibold text-emerald-700">
                Inventory Control
              </div>
              <h3 className="mt-1 text-lg font-bold">
                Know what is full, empty, or in-transit
              </h3>
              <p className="mt-2 text-sm text-gray-600">
                Track cylinder movement between factory, warehouse, and
                customers to avoid stockouts.
              </p>
              <div className="mt-4 rounded-lg bg-emerald-50 p-4 text-xs text-emerald-800">
                Example: Alerts when available stock falls below thresholds.
              </div>
            </div>
            <div className="glow-card rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="text-sm font-semibold text-fuchsia-700">
                Analytics
              </div>
              <h3 className="mt-1 text-lg font-bold">
                Spot trends and act with confidence
              </h3>
              <p className="mt-2 text-sm text-gray-600">
                Identify peak order windows, agent performance, and customer
                retention patterns to improve operations.
              </p>
              <div className="mt-4 rounded-lg bg-fuchsia-50 p-4 text-xs text-fuchsia-800">
                Example: Compare daily volume versus weekly moving average.
              </div>
            </div>
          </section>

          {/* Trust strip */}
          <section
            aria-label="Trusted By"
            className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
          >
            <div className="text-center text-xs font-semibold uppercase tracking-wide text-gray-500">
              Trusted by modern LPG agencies
            </div>
            <div className="mt-4 grid grid-cols-2 items-center justify-items-center gap-6 sm:grid-cols-4">
              <img
                src="/PNG/Group 115.png"
                alt="Brand 1"
                className="h-8 w-auto opacity-70"
              />
              <img
                src="/PNG/Group 121.png"
                alt="Brand 2"
                className="h-8 w-auto opacity-70"
              />
              <img
                src="/PNG/Group 142.png"
                alt="Brand 3"
                className="h-8 w-auto opacity-70"
              />
              <img
                src="/PNG/Group 144.png"
                alt="Brand 4"
                className="h-8 w-auto opacity-70"
              />
            </div>
          </section>

          {/* Pricing */}
          <section id="pricing" className="space-y-4">
            <div className="text-center">
              <h2 className="text-xl font-bold">Simple, scalable pricing</h2>
              <p className="mt-1 text-sm text-gray-600">
                Choose a plan that fits your volume.
              </p>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="glow-card rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <div className="text-sm font-semibold text-gray-700">
                  Starter
                </div>
                <div className="mt-1 text-2xl font-bold">
                  ₹4,999
                  <span className="text-sm font-medium text-gray-500">/mo</span>
                </div>
                <ul className="mt-3 space-y-2 text-sm text-gray-600">
                  <li>Up to 1,000 orders/month</li>
                  <li>Core dashboard & KPIs</li>
                  <li>Email support</li>
                </ul>
                <Link
                  to="/admin/login"
                  className="glow-cta mt-4 inline-flex items-center rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
                >
                  Get Started
                </Link>
              </div>
              <div className="glow-card rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm ring-1 ring-indigo-100">
                <div className="text-sm font-semibold text-indigo-700">
                  Growth
                </div>
                <div className="mt-1 text-2xl font-bold">
                  ₹14,999
                  <span className="text-sm font-medium text-gray-500">/mo</span>
                </div>
                <ul className="mt-3 space-y-2 text-sm text-gray-600">
                  <li>Up to 10,000 orders/month</li>
                  <li>Advanced analytics & alerts</li>
                  <li>Priority support</li>
                </ul>
                <Link
                  to="/admin/login"
                  className="glow-cta mt-4 inline-flex items-center rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
                >
                  Start Growth
                </Link>
              </div>
              <div className="glow-card rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <div className="text-sm font-semibold text-gray-700">
                  Enterprise
                </div>
                <div className="mt-1 text-2xl font-bold">Custom</div>
                <ul className="mt-3 space-y-2 text-sm text-gray-600">
                  <li>Unlimited volume</li>
                  <li>SSO/SAML, custom roles</li>
                  <li>Dedicated success manager</li>
                </ul>
                <a
                  href="#contact"
                  className="mt-4 inline-flex items-center rounded-md bg-gray-900 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-gray-800"
                >
                  Contact Sales
                </a>
              </div>
            </div>
          </section>

          {/* Testimonials */}
          <section
            aria-label="Testimonials"
            className="grid gap-6 sm:grid-cols-2"
          >
            <div className="glow-card rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <p className="text-sm text-gray-700">
                “Delivery delays dropped by 22% within the first month. The
                route grouping saved hours daily.”
              </p>
              <div className="mt-3 text-xs font-semibold text-gray-600">
                Operations Manager, CityGas
              </div>
            </div>
            <div className="glow-card rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <p className="text-sm text-gray-700">
                “The analytics view finally gave us clarity on peak windows and
                staffing needs.”
              </p>
              <div className="mt-3 text-xs font-semibold text-gray-600">
                Agency Owner, RapidLPG
              </div>
            </div>
          </section>
        </main>
      </div>

      {/* Footer */}
      <footer id="contact" className="mt-6 border-t border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-gray-600 sm:flex-row sm:px-6 lg:px-8">
          <p>
            © {new Date().getFullYear()} Purti Cylinder — All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <a href="#features" className="hover:text-gray-900">
              Features
            </a>
            <a href="#insights" className="hover:text-gray-900">
              Insights
            </a>
            <a href="#pricing" className="hover:text-gray-900">
              Pricing
            </a>
            <a
              href="/admin/login"
              className="font-semibold text-indigo-700 hover:text-indigo-800"
            >
              Admin Login
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
