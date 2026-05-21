import React from 'react';
import MetricCard from './components/MetricCard';
import SalesChart from './components/SalesChart';
import InventoryChart from './components/InventoryChart';
import Summary from './components/Summary';
import { METRICS } from './constants';
import { LayoutDashboard, Bell, Search, UserCircle } from 'lucide-react';

const App: React.FC = () => {
  return (
    <div className="min-h-screen w-full bg-[#0f172a] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-[#0f172a] to-black text-white selection:bg-indigo-500 selection:text-white">
      {/* Decorative ambient blobs */}
      <div className="fixed top-0 left-1/4 w-96 h-96 bg-indigo-600/20 rounded-full blur-[128px] pointer-events-none" />
      <div className="fixed bottom-0 right-1/4 w-96 h-96 bg-emerald-600/10 rounded-full blur-[128px] pointer-events-none" />

      {/* Navbar / Header */}
      <header className="sticky top-0 z-50 w-full border-b border-white/5 bg-[#0f172a]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600 rounded-lg">
                <LayoutDashboard className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-cyan-400">
              Lumina Retail
            </h1>
          </div>
          
          <div className="flex items-center gap-6">
            <div className="hidden md:flex relative group">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 group-hover:text-indigo-400 transition-colors" />
                <input 
                    type="text" 
                    placeholder="Search analytics..." 
                    className="bg-white/5 border border-white/10 rounded-full py-1.5 pl-10 pr-4 text-sm text-gray-300 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all w-64"
                />
            </div>
            <button className="relative p-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-full transition-colors">
                <Bell className="w-5 h-5" />
                <span className="absolute top-2 right-2 w-2 h-2 bg-rose-500 rounded-full animate-ping" />
                <span className="absolute top-2 right-2 w-2 h-2 bg-rose-500 rounded-full" />
            </button>
            <div className="flex items-center gap-3 border-l border-white/10 pl-6">
                <div className="text-right hidden sm:block">
                    <p className="text-sm font-medium text-white">Alex Morgan</p>
                    <p className="text-xs text-gray-400">Store Manager</p>
                </div>
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 p-[1px]">
                    <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center">
                        <UserCircle className="w-full h-full text-gray-300" />
                    </div>
                </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Metric Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {METRICS.map((metric, index) => (
            <MetricCard key={index} data={metric} />
          ))}
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SalesChart />
          <InventoryChart />
        </div>

        {/* Summary Section */}
        <Summary />
        
      </main>
    </div>
  );
};

export default App;