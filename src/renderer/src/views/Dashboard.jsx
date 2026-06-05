import React, { useEffect, useState } from 'react'
import { 
  TrendingUp, Wallet, Building, Users, RefreshCw
} from 'lucide-react'
import { toGujaratiDigits } from '../utils/gujaratiCalendar'

export default function Dashboard() {
  const [stats, setStats] = useState({
    cashBalance: 0,
    bankBalance: 0,
    outstanding: 0,
    receivables: 0,
    payables: 0,
    activeCustomers: 0,
    todaySales: 0,
    todayPurchases: 0,
    todayCashIn: 0,
    todayCashOut: 0,
    todayBankDeposit: 0,
    todayBankWithdrawal: 0
  })
  const [loading, setLoading] = useState(true)

  const fetchDashboardData = async () => {
    setLoading(true)
    try {
      const summary = await window.api.dashboard.getSummary()
      setStats(summary)
    } catch (err) {
      console.error('Failed to load dashboard data:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const formatCurrency = (val) => {
    const isNegative = val < 0
    const absVal = Math.abs(val)
    const formattedVal = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(absVal)
    
    // Convert numbers in string to Gujarati
    const gujString = toGujaratiDigits(formattedVal)
    return isNegative ? `-${gujString}` : gujString
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-muted-foreground text-sm">લોડ થઈ રહ્યું છે...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">મુખ્ય ડેશબોર્ડ (Dashboard)</h1>
          <p className="text-sm text-muted-foreground mt-1">Diamond Office ની નાણાકીય સ્થિતિનું વિહંગાવલોકન</p>
        </div>
        <button
          onClick={fetchDashboardData}
          className="btn-secondary flex items-center gap-2 text-xs py-1.5 px-3"
        >
          <RefreshCw className="w-3.5 h-3.5" /> અપડેટ કરો
        </button>
      </div>

      {/* Stats Cards Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Cash Balance */}
        <div className="card-container border-l-4 border-l-blue-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">રોકડ સિલક (Cash)</p>
              <h3 className="text-xl font-bold mt-2 text-blue-500">{formatCurrency(stats.cashBalance)}</h3>
            </div>
            <div className="p-2 bg-blue-500/10 text-blue-500 rounded-lg">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Bank Balance */}
        <div className="card-container border-l-4 border-l-indigo-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">બેંક બેલેન્સ (Bank)</p>
              <h3 className="text-xl font-bold mt-2 text-indigo-500">{formatCurrency(stats.bankBalance)}</h3>
            </div>
            <div className="p-2 bg-indigo-500/10 text-indigo-500 rounded-lg">
              <Building className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Active Customers */}
        <div className="card-container border-l-4 border-l-purple-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">સક્રિય ગ્રાહકો</p>
              <h3 className="text-xl font-bold mt-2 text-purple-500">
                {toGujaratiDigits(stats.activeCustomers)}
              </h3>
            </div>
            <div className="p-2 bg-purple-500/10 text-purple-500 rounded-lg">
              <Users className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Today's Daily Totals Summary Row */}
      <div className="card-container bg-secondary/15 border-border/80">
        <h4 className="text-sm font-semibold mb-4 text-primary flex items-center gap-1.5 uppercase tracking-wider">
          આજનો મેળ અને હિસાબ (Daily Totals Summary)
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 divide-y md:divide-y-0 md:divide-x divide-border">
          {/* Cash daily total */}
          <div className="space-y-3 pb-4 md:pb-0">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-blue-500" /> આજના કુલ રોકડા વ્યવહારો
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-muted-foreground">રોકડ આવક (+)</span>
                <p className="font-bold text-sm text-emerald-500 mt-0.5">{formatCurrency(stats.todayCashIn || 0)}</p>
              </div>
              <div>
                <span className="text-muted-foreground">રોકડ જાવક (-)</span>
                <p className="font-bold text-sm text-rose-500 mt-0.5">{formatCurrency(stats.todayCashOut || 0)}</p>
              </div>
            </div>
            <div className="pt-2 border-t border-border/60">
              <span className="text-[10px] text-muted-foreground uppercase">આજનો ચોખ્ખો મેળ</span>
              <p className={`font-bold text-sm mt-0.5 ${(stats.todayCashIn - stats.todayCashOut) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                {formatCurrency((stats.todayCashIn || 0) - (stats.todayCashOut || 0))}
              </p>
            </div>
          </div>

          {/* Bank daily total */}
          <div className="space-y-3 pt-4 md:pt-0 md:pl-6">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Building className="w-4 h-4 text-indigo-500" /> આજના કુલ બેંક વ્યવહારો
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-muted-foreground">બેંક ડિપોઝીટ (+)</span>
                <p className="font-bold text-sm text-emerald-500 mt-0.5">{formatCurrency(stats.todayBankDeposit || 0)}</p>
              </div>
              <div>
                <span className="text-muted-foreground">બેંક ઉપાડ (-)</span>
                <p className="font-bold text-sm text-rose-500 mt-0.5">{formatCurrency(stats.todayBankWithdrawal || 0)}</p>
              </div>
            </div>
            <div className="pt-2 border-t border-border/60">
              <span className="text-[10px] text-muted-foreground uppercase">આજનો ચોખ્ખો બેંક મેળ</span>
              <p className={`font-bold text-sm mt-0.5 ${(stats.todayBankDeposit - stats.todayBankWithdrawal) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                {formatCurrency((stats.todayBankDeposit || 0) - (stats.todayBankWithdrawal || 0))}
              </p>
            </div>
          </div>

          {/* Trade daily total */}
          <div className="space-y-3 pt-4 md:pt-0 md:pl-6">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-500" /> આજનો કુલ સોદા મેળ
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-muted-foreground">આજનું વેચાણ (+)</span>
                <p className="font-bold text-sm text-emerald-500 mt-0.5">{formatCurrency(stats.todaySales || 0)}</p>
              </div>
              <div>
                <span className="text-muted-foreground">આજની ખરીદી (-)</span>
                <p className="font-bold text-sm text-rose-500 mt-0.5">{formatCurrency(stats.todayPurchases || 0)}</p>
              </div>
            </div>
            <div className="pt-2 border-t border-border/60">
              <span className="text-[10px] text-muted-foreground uppercase">આજનો ચોખ્ખો વેપાર મેળ</span>
              <p className={`font-bold text-sm mt-0.5 ${(stats.todaySales - stats.todayPurchases) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                {formatCurrency((stats.todaySales || 0) - (stats.todayPurchases || 0))}
              </p>
            </div>
          </div>
        </div>
      </div>


    </div>
  )
}
