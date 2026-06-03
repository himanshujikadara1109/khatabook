import React, { useEffect, useState } from 'react'
import { Calendar, TrendingUp, TrendingDown, RefreshCw, FileText, Download, Wallet, Building, Users } from 'lucide-react'
import { toGujaratiDigits } from '../utils/gujaratiCalendar'

export default function Reports() {
  const [activeSubTab, setActiveSubTab] = useState('daily') // 'daily', 'monthly', 'yearly', 'nohisab'
  const [dailyData, setDailyData] = useState([])
  const [monthlyData, setMonthlyData] = useState([])
  const [yearlyData, setYearlyData] = useState([])
  const [nohisabData, setNohisabData] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchReports = async () => {
    setLoading(true)
    try {
      if (activeSubTab === 'daily') {
        const data = await window.api.reports.getDaily()
        setDailyData(data)
      } else if (activeSubTab === 'monthly') {
        const data = await window.api.reports.getMonthly()
        setMonthlyData(data)
      } else if (activeSubTab === 'yearly') {
        const data = await window.api.reports.getYearly()
        setYearlyData(data)
      } else if (activeSubTab === 'nohisab') {
        const data = await window.api.customer.getAll()
        setNohisabData(data)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReports()
  }, [activeSubTab])

  const formatCurrency = (val) => {
    const isNegative = val < 0
    const absVal = Math.abs(val)
    const formattedVal = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(absVal)

    const gujString = toGujaratiDigits(formattedVal)
    return isNegative ? `-${gujString}` : gujString
  }

  const handleExport = async () => {
    try {
      let exportType = ''
      let exportData = []
      let title = ''

      if (activeSubTab === 'daily') {
        exportType = 'reports_daily'
        exportData = dailyData
        title = 'Daily_Report'
      } else if (activeSubTab === 'monthly') {
        exportType = 'reports_monthly'
        exportData = monthlyData
        title = 'Monthly_Report'
      } else if (activeSubTab === 'yearly') {
        exportType = 'reports_yearly'
        exportData = yearlyData
        title = 'Yearly_Report'
      } else if (activeSubTab === 'nohisab') {
        exportType = 'reports_nohisab'
        exportData = nohisabData
        title = 'Trial_Balance_Report'
      }

      if (exportData.length === 0) {
        alert('નિકાસ કરવા માટે કોઈ માહિતી ઉપલબ્ધ નથી.')
        return
      }

      const res = await window.api.excel.exportData(exportType, exportData, title)
      if (res.success) {
        alert(`રિપોર્ટ સફળતાપૂર્વક નિકાસ (Export) થઈ ગયો છે!\nફાઇલ પાથ: ${res.path}`)
      } else if (!res.canceled) {
        alert(`નિકાસ નિષ્ફળ ગઈ: ${res.error}`)
      }
    } catch (err) {
      alert(`ભૂલ આવી: ${err.message}`)
    }
  }

  // Calculate totals for nohisab/trial balance
  const getNohisabTotals = () => {
    let totalDebit = 0
    let totalCredit = 0
    let totalReceivables = 0
    let totalPayables = 0

    nohisabData.forEach(c => {
      totalDebit += c.total_debit || 0
      totalCredit += c.total_credit || 0
      if (c.pending_amount > 0) totalReceivables += c.pending_amount
      if (c.pending_amount < 0) totalPayables += Math.abs(c.pending_amount)
    })

    return {
      totalDebit,
      totalCredit,
      totalReceivables,
      totalPayables,
      netDifference: totalReceivables - totalPayables
    }
  }

  const nohisabTotals = getNohisabTotals()

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">નાણાકીય અહેવાલો (Reports & Registers)</h1>
          <p className="text-sm text-muted-foreground mt-1">બધા જ ખાતા, વ્યવહાર અને વેપાર અહેવાલો પત્રક</p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleExport}
            className="btn-secondary flex items-center gap-2 text-xs py-2"
          >
            <Download className="w-4 h-4" /> એક્સપોર્ટ પત્રક
          </button>
          <button
            onClick={fetchReports}
            className="btn-secondary flex items-center gap-2 text-xs py-2"
          >
            <RefreshCw className="w-3.5 h-3.5" /> અપડેટ
          </button>
        </div>
      </div>

      {/* Sub Tabs Selection (Daily, Monthly, Yearly, Nohisab) */}
      <div className="flex border-b border-border gap-2 max-w-2xl overflow-x-auto">
        <button
          onClick={() => setActiveSubTab('daily')}
          className={`px-4 py-2.5 text-xs font-bold transition-all relative border-b-2 ${activeSubTab === 'daily' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
        >
          દૈનિક મેળ (Daily)
        </button>
        <button
          onClick={() => setActiveSubTab('monthly')}
          className={`px-4 py-2.5 text-xs font-bold transition-all relative border-b-2 ${activeSubTab === 'monthly' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
        >
          માસિક મેળ (Monthly)
        </button>
        <button
          onClick={() => setActiveSubTab('yearly')}
          className={`px-4 py-2.5 text-xs font-bold transition-all relative border-b-2 ${activeSubTab === 'yearly' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
        >
          વાર્ષિક મેળ (Yearly)
        </button>
        <button
          onClick={() => setActiveSubTab('nohisab')}
          className={`px-4 py-2.5 text-xs font-bold transition-all relative border-b-2 ${activeSubTab === 'nohisab' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
        >
          કુલ બાકી મેળ (Trial Balance / Nohisab)
        </button>
      </div>

      {/* Tab Contents */}
      {loading ? (
        <div className="card-container flex items-center justify-center min-h-[300px]">
          <div className="flex flex-col items-center gap-2">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
            <p className="text-muted-foreground text-xs">લોડ થઈ રહ્યું છે...</p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Sub Tab: Daily Report */}
          {activeSubTab === 'daily' && (
            <div className="card-container p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-secondary/40 border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      <th className="px-6 py-4">તારીખ (Date)</th>
                      <th className="px-6 py-4 text-right text-blue-400">રોકડ આવક (+)</th>
                      <th className="px-6 py-4 text-right text-rose-400">રોકડ જાવક (-)</th>
                      <th className="px-6 py-4 text-right text-indigo-400">બેંક ડિપોઝીટ (+)</th>
                      <th className="px-6 py-4 text-right text-rose-400">બેંક ઉપાડ (-)</th>
                      <th className="px-6 py-4 text-right text-emerald-500">કુલ વેચાણ (+)</th>
                      <th className="px-6 py-4 text-right text-amber-500">કુલ ખરીદી (-)</th>
                      <th className="px-6 py-4 text-right text-foreground">આજનો ચોખ્ખો વેપાર મેળ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-xs">
                    {dailyData.length > 0 ? (
                      dailyData.map((d, index) => (
                        <tr key={index} className="hover:bg-secondary/15 transition-colors">
                          <td className="px-6 py-4 text-muted-foreground font-semibold flex items-center gap-1.5 whitespace-nowrap">
                            <Calendar className="w-3.5 h-3.5 text-primary" /> {toGujaratiDigits(d.date)}
                          </td>
                          <td className="px-6 py-4 text-right text-emerald-500">{d.cash_in > 0 ? formatCurrency(d.cash_in) : '-'}</td>
                          <td className="px-6 py-4 text-right text-rose-500">{d.cash_out > 0 ? formatCurrency(d.cash_out) : '-'}</td>
                          <td className="px-6 py-4 text-right text-emerald-500">{d.bank_in > 0 ? formatCurrency(d.bank_in) : '-'}</td>
                          <td className="px-6 py-4 text-right text-rose-500">{d.bank_out > 0 ? formatCurrency(d.bank_out) : '-'}</td>
                          <td className="px-6 py-4 text-right text-emerald-500 font-semibold">{d.sales > 0 ? formatCurrency(d.sales) : '-'}</td>
                          <td className="px-6 py-4 text-right text-amber-500 font-semibold">{d.purchases > 0 ? formatCurrency(d.purchases) : '-'}</td>
                          <td className={`px-6 py-4 text-right font-bold ${(d.sales - d.purchases) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                            {formatCurrency(d.sales - d.purchases)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="8" className="px-6 py-12 text-center text-muted-foreground font-light">
                          હજુ સુધી કોઈ વ્યવહાર પત્રક મળ્યા નથી.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub Tab: Monthly Report */}
          {activeSubTab === 'monthly' && (
            <div className="card-container p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-secondary/40 border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      <th className="px-6 py-4">માસ (Month)</th>
                      <th className="px-6 py-4 text-right text-blue-400">માસિક રોકડ આવક (+)</th>
                      <th className="px-6 py-4 text-right text-rose-400">માસિક રોકડ જાવક (-)</th>
                      <th className="px-6 py-4 text-right text-indigo-400">માસિક બેંક આવક (+)</th>
                      <th className="px-6 py-4 text-right text-rose-400">માસિક બેંક ઉપાડ (-)</th>
                      <th className="px-6 py-4 text-right text-emerald-500">કુલ વેચાણ (+)</th>
                      <th className="px-6 py-4 text-right text-amber-500">કુલ ખરીદી (-)</th>
                      <th className="px-6 py-4 text-right text-foreground">માસિક ચોખ્ખો વેપાર મેળ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-xs">
                    {monthlyData.length > 0 ? (
                      monthlyData.map((m, index) => (
                        <tr key={index} className="hover:bg-secondary/15 transition-colors">
                          <td className="px-6 py-4 text-foreground font-bold whitespace-nowrap">
                            {toGujaratiDigits(m.month_str)}
                          </td>
                          <td className="px-6 py-4 text-right text-emerald-500">{m.cash_in > 0 ? formatCurrency(m.cash_in) : '-'}</td>
                          <td className="px-6 py-4 text-right text-rose-500">{m.cash_out > 0 ? formatCurrency(m.cash_out) : '-'}</td>
                          <td className="px-6 py-4 text-right text-emerald-500">{m.bank_in > 0 ? formatCurrency(m.bank_in) : '-'}</td>
                          <td className="px-6 py-4 text-right text-rose-500">{m.bank_out > 0 ? formatCurrency(m.bank_out) : '-'}</td>
                          <td className="px-6 py-4 text-right text-emerald-500 font-semibold">{m.sales > 0 ? formatCurrency(m.sales) : '-'}</td>
                          <td className="px-6 py-4 text-right text-amber-500 font-semibold">{m.purchases > 0 ? formatCurrency(m.purchases) : '-'}</td>
                          <td className={`px-6 py-4 text-right font-bold ${(m.sales - m.purchases) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                            {formatCurrency(m.sales - m.purchases)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="8" className="px-6 py-12 text-center text-muted-foreground font-light">
                          હજુ સુધી કોઈ વ્યવહાર પત્રક મળ્યા નથી.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub Tab: Yearly Report */}
          {activeSubTab === 'yearly' && (
            <div className="card-container p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-secondary/40 border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      <th className="px-6 py-4">વર્ષ (Year)</th>
                      <th className="px-6 py-4 text-right text-blue-400">કુલ રોકડ આવક (+)</th>
                      <th className="px-6 py-4 text-right text-rose-400">કુલ રોકડ જાવક (-)</th>
                      <th className="px-6 py-4 text-right text-indigo-400">કુલ બેંક આવક (+)</th>
                      <th className="px-6 py-4 text-right text-rose-400">કુલ બેંક ઉપાડ (-)</th>
                      <th className="px-6 py-4 text-right text-emerald-500">કુલ વેચાણ (+)</th>
                      <th className="px-6 py-4 text-right text-amber-500">કુલ ખરીદી (-)</th>
                      <th className="px-6 py-4 text-right text-foreground">વાર્ષિક ચોખ્ખો વેપાર મેળ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-xs">
                    {yearlyData.length > 0 ? (
                      yearlyData.map((y, index) => (
                        <tr key={index} className="hover:bg-secondary/15 transition-colors">
                          <td className="px-6 py-4 text-foreground font-bold whitespace-nowrap">
                            {toGujaratiDigits(y.year_str)}
                          </td>
                          <td className="px-6 py-4 text-right text-emerald-500">{y.cash_in > 0 ? formatCurrency(y.cash_in) : '-'}</td>
                          <td className="px-6 py-4 text-right text-rose-500">{y.cash_out > 0 ? formatCurrency(y.cash_out) : '-'}</td>
                          <td className="px-6 py-4 text-right text-emerald-500">{y.bank_in > 0 ? formatCurrency(y.bank_in) : '-'}</td>
                          <td className="px-6 py-4 text-right text-rose-500">{y.bank_out > 0 ? formatCurrency(y.bank_out) : '-'}</td>
                          <td className="px-6 py-4 text-right text-emerald-500 font-semibold">{y.sales > 0 ? formatCurrency(y.sales) : '-'}</td>
                          <td className="px-6 py-4 text-right text-amber-500 font-semibold">{y.purchases > 0 ? formatCurrency(y.purchases) : '-'}</td>
                          <td className={`px-6 py-4 text-right font-bold ${(y.sales - y.purchases) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                            {formatCurrency(y.sales - y.purchases)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="8" className="px-6 py-12 text-center text-muted-foreground font-light">
                          હજુ સુધી કોઈ વ્યવહાર પત્રક મળ્યા નથી.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub Tab: Nohisab / Trial Balance */}
          {activeSubTab === 'nohisab' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Nohisab totals cards summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="card-container flex items-center justify-between border-l-4 border-l-teal-500 bg-secondary/15">
                  <div>
                    <span className="text-xs text-muted-foreground uppercase">કુલ લેણાં (Receivables)</span>
                    <p className="text-xl font-bold mt-1 text-teal-500">{formatCurrency(nohisabTotals.totalReceivables)}</p>
                  </div>
                  <div className="p-2.5 bg-teal-500/10 text-teal-500 rounded-lg">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                </div>

                <div className="card-container flex items-center justify-between border-l-4 border-l-rose-500 bg-secondary/15">
                  <div>
                    <span className="text-xs text-muted-foreground uppercase">કુલ દેવાં (Payables)</span>
                    <p className="text-xl font-bold mt-1 text-rose-500">{formatCurrency(nohisabTotals.totalPayables)}</p>
                  </div>
                  <div className="p-2.5 bg-rose-500/10 text-rose-500 rounded-lg">
                    <TrendingDown className="w-5 h-5" />
                  </div>
                </div>

                <div className="card-container flex items-center justify-between border-l-4 border-l-primary bg-secondary/15">
                  <div>
                    <span className="text-xs text-muted-foreground uppercase">કુલ વેપાર નફો મેળ</span>
                    <p className={`text-xl font-bold mt-1 ${nohisabTotals.netDifference >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {formatCurrency(nohisabTotals.netDifference)}
                    </p>
                  </div>
                  <div className="p-2.5 bg-primary/10 text-primary rounded-lg">
                    <FileText className="w-5 h-5" />
                  </div>
                </div>
              </div>

              {/* Balances Directory */}
              <div className="card-container p-0 overflow-hidden">
                <div className="px-6 py-4 bg-secondary/20 border-b border-border">
                  <h4 className="font-semibold text-sm flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-primary" /> બધી પાર્ટીઓના ખાતાની બાકી સિલ્લક પત્રક
                  </h4>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-secondary/40 border-b border-border text-xs font-semibold text-muted-foreground">
                        <th className="px-6 py-3">પાર્ટી / ગ્રાહકનું નામ</th>
                        <th className="px-6 py-3">મોબાઈલ નંબર</th>
                        <th className="px-6 py-3 text-right">કુલ ઉધાર (Sales)</th>
                        <th className="px-6 py-3 text-right">કુલ જમા (Payments)</th>
                        <th className="px-6 py-3 text-right">બાકી રકમ (Balance)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-xs">
                      {nohisabData.length > 0 ? (
                        nohisabData.map((c) => (
                          <tr key={c.id} className="hover:bg-secondary/15 transition-colors">
                            <td className="px-6 py-3 font-semibold text-foreground">{c.name}</td>
                            <td className="px-6 py-3 text-muted-foreground">{c.mobile ? toGujaratiDigits(c.mobile) : '-'}</td>
                            <td className="px-6 py-3 text-right text-rose-500/80">{formatCurrency(c.total_debit || 0)}</td>
                            <td className="px-6 py-3 text-right text-emerald-500/80">{formatCurrency(c.total_credit || 0)}</td>
                            <td className={`px-6 py-3 text-right font-bold ${c.pending_amount > 0 ? 'text-rose-500' : c.pending_amount < 0 ? 'text-emerald-500' : 'text-muted-foreground'}`}>
                              {c.pending_amount !== 0 ? formatCurrency(c.pending_amount) : 'સરભર'}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="5" className="px-6 py-10 text-center text-muted-foreground font-light">
                            કોઈ ખાતાઓ મળ્યા નથી.
                          </td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="bg-secondary/30 font-bold border-t border-border/80 text-xs">
                        <td colSpan="2" className="px-6 py-4 text-foreground uppercase">કુલ સરવાળા (Summary)</td>
                        <td className="px-6 py-4 text-right text-rose-500">{formatCurrency(nohisabTotals.totalReceivables)}</td>
                        <td className="px-6 py-4 text-right text-emerald-500">{formatCurrency(nohisabTotals.totalPayables)}</td>
                        <td className={`px-6 py-4 text-right font-extrabold ${nohisabTotals.netDifference >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                          {formatCurrency(nohisabTotals.netDifference)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
