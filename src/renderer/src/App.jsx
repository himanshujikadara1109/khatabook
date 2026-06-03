import React, { useState, useEffect } from 'react'
import { 
  LayoutDashboard, Users, BookOpen, Wallet, Building, 
  Database, Settings as SettingsIcon, LogOut, Sun, Moon,
  Shield, User, Landmark, FileText, Search as SearchIcon
} from 'lucide-react'
import { getVikramSamvatDetails, formatEnglishDateGujarati } from './utils/gujaratiCalendar'

// Views
import Login from './views/Login'
import Dashboard from './views/Dashboard'
import Customers from './views/Customers'
import Ledger from './views/Ledger'
import CashBook from './views/CashBook'
import BankBook from './views/BankBook'
import Backup from './views/Backup'
import Settings from './views/Settings'
import Reports from './views/Reports'
import Search from './views/Search'

export default function App() {
  const [currentUser, setCurrentUser] = useState(null)
  const [activeTab, setActiveTab] = useState('dashboard')
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  
  // App Config Settings
  const [appSettings, setAppSettings] = useState({
    company_name: 'Diamond Office',
    theme: 'dark',
    gujarati_font: 'Noto Sans Gujarati'
  })

  // Date and Panchang States
  const [currentVS, setCurrentVS] = useState('')
  const [currentDate, setCurrentDate] = useState('')

  // Load app settings and setup calendar
  const loadSettingsAndCalendar = async () => {
    try {
      const data = await window.api.settings.getAll()
      if (data && data.company_name) {
        setAppSettings(data)
        applyTheme(data.theme)
      }
    } catch (err) {
      console.error('Failed to load settings:', err)
    }

    // Initialize calendar
    const now = new Date()
    setCurrentVS(getVikramSamvatDetails(now).formatted)
    setCurrentDate(formatEnglishDateGujarati(now))
  }

  useEffect(() => {
    loadSettingsAndCalendar()
    
    // Refresh date at midnight
    const timer = setInterval(() => {
      const now = new Date()
      setCurrentVS(getVikramSamvatDetails(now).formatted)
      setCurrentDate(formatEnglishDateGujarati(now))
    }, 60000)

    return () => clearInterval(timer)
  }, [])

  const applyTheme = (theme) => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }

  const handleSettingsChange = (newSettings) => {
    setAppSettings(newSettings)
    applyTheme(newSettings.theme)
  }

  const handleLoginSuccess = (user) => {
    setCurrentUser(user)
    // Run automated daily backup on successful admin/user login!
    window.api.backup.createAuto().then(res => {
      if (res.success) console.log('Auto daily backup created at login:', res.path)
    })
  }

  const handleLogout = () => {
    setCurrentUser(null)
    setActiveTab('dashboard')
    setSelectedCustomer(null)
  }

  const handleNavigateToLedger = (customer) => {
    setSelectedCustomer(customer)
    setActiveTab('ledger')
  }

  if (!currentUser) {
    return <Login onLoginSuccess={handleLoginSuccess} />
  }

  return (
    <div 
      className="min-h-screen flex bg-background text-foreground overflow-hidden"
      style={{ fontFamily: `Outfit, Inter, ${appSettings.gujarati_font === 'Noto Sans Gujarati' ? '"Noto Sans Gujarati"' : appSettings.gujarati_font}, sans-serif` }}
    >
      {/* 1. Sidebar Panel */}
      <aside className="w-64 bg-card border-r border-border shrink-0 flex flex-col justify-between relative overflow-hidden">
        {/* Glowing Top Accent for Sidebar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary to-primary/40"></div>
        
        <div>
          {/* Company Branding */}
          <div className="p-6 border-b border-border flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-primary-foreground shadow-lg shadow-primary/20">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-sm tracking-tight text-foreground">{appSettings.company_name}</h2>
              <span className="text-[10px] text-primary font-semibold tracking-widest uppercase">Accounts Pro</span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="p-4 space-y-1">
            <button
              onClick={() => { setActiveTab('dashboard'); setSelectedCustomer(null); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-semibold rounded-lg transition-all ${activeTab === 'dashboard' ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/10' : 'text-muted-foreground hover:bg-secondary/50 hover:text-foreground'}`}
            >
              <LayoutDashboard className="w-4 h-4" />
              ડેશબોર્ડ (Dashboard)
            </button>

            <button
              onClick={() => { setActiveTab('customers'); setSelectedCustomer(null); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-semibold rounded-lg transition-all ${activeTab === 'customers' || activeTab === 'ledger' ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/10' : 'text-muted-foreground hover:bg-secondary/50 hover:text-foreground'}`}
            >
              <Users className="w-4 h-4" />
              ગ્રાહકો અને લેજર (Ledger)
            </button>

            <button
              onClick={() => { setActiveTab('cash'); setSelectedCustomer(null); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-semibold rounded-lg transition-all ${activeTab === 'cash' ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/10' : 'text-muted-foreground hover:bg-secondary/50 hover:text-foreground'}`}
            >
              <Wallet className="w-4 h-4" />
              રોકડ મેળ (Cash Book)
            </button>

            <button
              onClick={() => { setActiveTab('bank'); setSelectedCustomer(null); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-semibold rounded-lg transition-all ${activeTab === 'bank' ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/10' : 'text-muted-foreground hover:bg-secondary/50 hover:text-foreground'}`}
            >
              <Building className="w-4 h-4" />
              બેંક મેળ (Bank Book)
            </button>

            <button
              onClick={() => { setActiveTab('reports'); setSelectedCustomer(null); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-semibold rounded-lg transition-all ${activeTab === 'reports' ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/10' : 'text-muted-foreground hover:bg-secondary/50 hover:text-foreground'}`}
            >
              <FileText className="w-4 h-4" />
              અહેવાલો પત્રક (Reports)
            </button>

            <button
              onClick={() => { setActiveTab('search'); setSelectedCustomer(null); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-semibold rounded-lg transition-all ${activeTab === 'search' ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/10' : 'text-muted-foreground hover:bg-secondary/50 hover:text-foreground'}`}
            >
              <SearchIcon className="w-4 h-4" />
              શોધખોળ મેળ (Global Search)
            </button>

            <button
              onClick={() => { setActiveTab('backup'); setSelectedCustomer(null); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-semibold rounded-lg transition-all ${activeTab === 'backup' ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/10' : 'text-muted-foreground hover:bg-secondary/50 hover:text-foreground'}`}
            >
              <Database className="w-4 h-4" />
              બેકઅપ સિસ્ટમ (Backup)
            </button>

            <button
              onClick={() => { setActiveTab('settings'); setSelectedCustomer(null); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-semibold rounded-lg transition-all ${activeTab === 'settings' ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/10' : 'text-muted-foreground hover:bg-secondary/50 hover:text-foreground'}`}
            >
              <SettingsIcon className="w-4 h-4" />
              સેટિંગ્સ પેનલ (Settings)
            </button>
          </nav>
        </div>

        {/* User profile & Logout */}
        <div className="p-4 border-t border-border space-y-3 bg-secondary/15">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs uppercase">
                {currentUser.username[0]}
              </div>
              <div className="flex flex-col text-[11px] leading-tight">
                <span className="font-bold text-foreground truncate max-w-[100px]">{currentUser.username}</span>
                <span className="text-muted-foreground flex items-center gap-0.5 mt-0.5">
                  <Shield className="w-3 h-3 text-primary/80" />
                  {currentUser.role === 'admin' ? 'Admin' : 'Staff'}
                </span>
              </div>
            </div>
            
            <button
              title="થીમ બદલો"
              onClick={() => {
                const nextTheme = appSettings.theme === 'dark' ? 'light' : 'dark'
                window.api.settings.set('theme', nextTheme).then(() => {
                  handleSettingsChange({ ...appSettings, theme: nextTheme })
                })
              }}
              className="p-1.5 hover:bg-secondary rounded-lg text-muted-foreground hover:text-foreground transition-all"
            >
              {appSettings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <button
            onClick={handleLogout}
            className="w-full py-1.5 text-xs font-bold text-rose-500 bg-rose-500/10 hover:bg-rose-500/20 rounded-lg flex items-center justify-center gap-2 border border-rose-500/10 active:scale-[0.98] transition-all"
          >
            <LogOut className="w-3.5 h-3.5" /> લૉગઆઉટ કરો
          </button>
        </div>
      </aside>

      {/* 2. Main Page Layout (Header + Scrollable View) */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar Header */}
        <header className="h-16 border-b border-border bg-card shrink-0 flex items-center justify-between px-8 relative z-10">
          <div className="text-xs text-muted-foreground font-semibold flex items-center gap-2">
            <span>તારીખ:</span>
            <span className="text-foreground">{currentDate}</span>
          </div>

          {/* Vikram Samvat Live Display */}
          <div className="bg-primary/10 border border-primary/20 text-primary px-4 py-1.5 rounded-full text-xs font-bold font-gujarati flex items-center gap-1.5 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
            {currentVS}
          </div>
        </header>

        {/* Scrollable View Content */}
        <main className="flex-1 overflow-y-auto p-8 focus:outline-none relative">
          <div className="max-w-7xl mx-auto pb-10">
            {activeTab === 'dashboard' && <Dashboard />}
            {activeTab === 'customers' && <Customers onNavigateToLedger={handleNavigateToLedger} />}
            {activeTab === 'ledger' && <Ledger customer={selectedCustomer} onBack={() => setActiveTab('customers')} />}
            {activeTab === 'cash' && <CashBook />}
            {activeTab === 'bank' && <BankBook />}
            {activeTab === 'reports' && <Reports />}
            {activeTab === 'search' && <Search onNavigateToLedger={handleNavigateToLedger} />}
            {activeTab === 'backup' && <Backup />}
            {activeTab === 'settings' && <Settings currentUser={currentUser} onSettingsChange={handleSettingsChange} />}
          </div>
        </main>
      </div>
    </div>
  )
}
