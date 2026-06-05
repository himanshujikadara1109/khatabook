import React, { useEffect, useState } from 'react'
import { ArrowLeft, Plus, Download, Upload, Calendar, ArrowUpRight, ArrowDownLeft, Trash2, Tag, RefreshCw, Building, Landmark } from 'lucide-react'
import { toGujaratiDigits } from '../utils/gujaratiCalendar'

export default function Ledger({ customer, onBack }) {
   const [entries, setEntries] = useState([])
  const [runningBalance, setRunningBalance] = useState(0)
  const [loading, setLoading] = useState(true)
  
  // Sub Tab and Cash/Bank states
  const [activeSubTab, setActiveSubTab] = useState('ledger') // 'ledger', 'cash', 'bank'
  const [cashEntries, setCashEntries] = useState([])
  const [bankEntries, setBankEntries] = useState([])
  
  // New Entry Form State
  const [showForm, setShowForm] = useState(false)
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [description, setDescription] = useState('')
  const [entryType, setEntryType] = useState('debit') // 'debit' = sale / we paid, 'credit' = customer payment
  const [amount, setAmount] = useState('')
  const [paymentType, setPaymentType] = useState('cash') // 'cash' or 'bank'
  const [chequeNo, setChequeNo] = useState('')
  const [bankName, setBankName] = useState('')

  const fetchLedger = async () => {
    setLoading(true)
    try {
      const ledgerData = await window.api.ledger.getByCustomer(customer.id)
      const cashData = await window.api.cash.getAll()
      const bankData = await window.api.bank.getAll()

      // 1. Filter direct cash entries (where ledger_id is null/falsy)
      const directCash = cashData
        .filter(e => 
          !e.ledger_id && e.party_name && e.party_name.trim().toLowerCase() === customer.name.trim().toLowerCase()
        )
        .map(e => ({
          ...e,
          debit: e.type === 'out' ? e.amount : 0,
          credit: e.type === 'in' ? e.amount : 0,
          payment_type: 'cash',
          isDirectCash: true
        }))

      // 2. Filter direct bank entries (where ledger_id is null/falsy)
      const directBank = bankData
        .filter(e => 
          !e.ledger_id && e.party_name && e.party_name.trim().toLowerCase() === customer.name.trim().toLowerCase()
        )
        .map(e => ({
          ...e,
          debit: e.type === 'withdrawal' ? e.amount : 0,
          credit: e.type === 'deposit' ? e.amount : 0,
          payment_type: 'bank',
          isDirectBank: true
        }))

      // 3. Map standard ledger entries
      const standardLedger = ledgerData.map(e => ({
        ...e,
        isLedger: true
      }))

      // 4. Consolidate and sort chronologically
      const consolidated = [...standardLedger, ...directCash, ...directBank]
      consolidated.sort((a, b) => {
        const dateDiff = a.date.localeCompare(b.date)
        if (dateDiff !== 0) return dateDiff
        
        const typeA = a.isLedger ? 0 : a.isDirectCash ? 1 : 2
        const typeB = b.isLedger ? 0 : b.isDirectCash ? 1 : 2
        if (typeA !== typeB) return typeA - typeB
        
        return a.id - b.id
      })

      // 5. Calculate running balance for each consolidated entry
      let currentBal = 0
      const processed = consolidated.map(entry => {
        currentBal = currentBal + (entry.debit || 0) - (entry.credit || 0)
        return {
          ...entry,
          runningBal: currentBal
        }
      })
      
      setEntries(processed)
      setRunningBalance(currentBal)

      // Also set Cash Book sub-tab entries (all entries matching name)
      const filteredCash = cashData.filter(e => 
        e.party_name && e.party_name.trim().toLowerCase() === customer.name.trim().toLowerCase()
      )
      setCashEntries(filteredCash)

      // Also set Bank Book sub-tab entries (all entries matching name)
      const filteredBank = bankData.filter(e => 
        e.party_name && e.party_name.trim().toLowerCase() === customer.name.trim().toLowerCase()
      )
      setBankEntries(filteredBank)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (customer) {
      fetchLedger()
    }
  }, [customer])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!amount || isNaN(amount) || Number(amount) <= 0) {
      alert('કૃપા કરીને સાચી રકમ દાખલ કરો!')
      return
    }

    const val = Number(amount)
    const payload = {
      customer_id: customer.id,
      party_name: customer.name, // used to add context in cash/bank books
      date,
      description,
      debit: entryType === 'debit' ? val : 0,
      credit: entryType === 'credit' ? val : 0,
      payment_type: paymentType,
      cheque_no: paymentType === 'bank' ? chequeNo : '',
      bank_name: paymentType === 'bank' ? bankName : ''
    }

    try {
      await window.api.ledger.add(payload)
      setShowForm(false)
      setDescription('')
      setAmount('')
      setChequeNo('')
      setBankName('')
      fetchLedger()
    } catch (err) {
      console.error(err)
    }
  }

  const handleDelete = async (entry) => {
    let confirmMsg = 'શું તમે ખરેખર આ એન્ટ્રી ડીલીટ કરવા માંગો છો?'
    if (entry.isDirectCash) {
      confirmMsg = 'શું તમે ખરેખર આ રોકડ મેળની એન્ટ્રી ડીલીટ કરવા માંગો છો?'
    } else if (entry.isDirectBank) {
      confirmMsg = 'શું તમે ખરેખર આ બેંક મેળની એન્ટ્રી ડીલીટ કરવા માંગો છો?'
    } else {
      confirmMsg = 'શું તમે ખરેખર આ ખાતાવહી એન્ટ્રી ડીલીટ કરવા માંગો છો? (નોંધ: આનાથી સંકળાયેલ રોકડ મેળ કે બેંક મેળની એન્ટ્રી પણ ઓટોમેટિકલી ડીલીટ થઈ જશે)'
    }

    if (confirm(confirmMsg)) {
      try {
        if (entry.isDirectCash) {
          await window.api.cash.delete(entry.id)
        } else if (entry.isDirectBank) {
          await window.api.bank.delete(entry.id)
        } else {
          await window.api.ledger.delete(entry.id)
        }
        fetchLedger()
      } catch (err) {
        console.error(err)
      }
    }
  }

  const formatCurrency = (val, raw = false) => {
    const isNegative = val < 0
    const absVal = Math.abs(val)
    const formattedVal = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(absVal)
    
    const gujString = toGujaratiDigits(formattedVal)
    if (raw) return isNegative ? `-${gujString}` : gujString
    return isNegative ? `-${gujString} (જમા)` : `${gujString} (ઉધાર)`
  }

  const formatDateForDisplay = (dateStr) => {
    if (!dateStr) return ''
    const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (match) {
      return `${match[3]}-${match[2]}-${match[1]}`
    }
    return dateStr
  }



  const handleExport = async () => {
    try {
      const res = await window.api.excel.exportData('ledger', entries, `${customer.name}_Ledger`)
      if (res.success) {
        alert(`ખાતાવહી સફળતાપૂર્વક નિકાસ (Export) થઈ ગઈ છે!\nફાઇલ પાથ: ${res.path}`)
      } else if (!res.canceled) {
        alert(`નિકાસ નિષ્ફળ ગઈ: ${res.error}`)
      }
    } catch (err) {
      alert(`ભૂલ આવી: ${err.message}`)
    }
  }

  const handleImport = async () => {
    try {
      const res = await window.api.excel.importData('ledger')
      if (res.success) {
        if (!res.list || res.list.length === 0) {
          alert('ફાઇલ ખાલી છે અથવા કોઈ રેકોર્ડ મળ્યો નથી.')
          return
        }
        if (confirm(`ફાઈલમાંથી ${toGujaratiDigits(res.list.length)} વ્યવહારો મળ્યા છે. શું તમે આ બધી એન્ટ્રીઓને આ ખાતાવહીમાં આયાત કરવા માંગો છો?`)) {
          const entriesWithCustomerId = res.list.map(entry => ({
            ...entry,
            customer_id: customer.id,
            party_name: customer.name
          }))
          await window.api.ledger.addMany(entriesWithCustomerId)
          alert('બધા વ્યવહારો સફળતાપૂર્વક આયાત થઈ ગયા છે!')
          fetchLedger()
        }
      } else if (!res.canceled) {
        alert(`આયાત નિષ્ફળ ગઈ: ${res.error}`)
      }
    } catch (err) {
      alert(`ભૂલ આવી: ${err.message}`)
    }
  }

  if (!customer) return null

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <button 
            onClick={onBack}
            className="p-2 rounded-lg bg-secondary hover:bg-secondary/80 text-foreground transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold tracking-tight">{customer.name} ની ખાતાવહી</h1>
            <p className="text-xs text-muted-foreground mt-0.5">મોબાઈલ: {customer.mobile ? toGujaratiDigits(customer.mobile) : '-'}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={handleImport}
            className="btn-secondary flex items-center gap-2 text-xs py-2"
          >
            <Upload className="w-4 h-4" /> આયાત (Import)
          </button>
          <button 
            onClick={handleExport}
            className="btn-secondary flex items-center gap-2 text-xs py-2"
          >
            <Download className="w-4 h-4" /> નિકાસ (Export)
          </button>
          {activeSubTab === 'ledger' && (
            <button 
              onClick={() => setShowForm(!showForm)}
              className="btn-primary flex items-center gap-2 text-xs py-2 animate-in fade-in duration-200"
            >
              <Plus className="w-4 h-4" /> નવી એન્ટ્રી ઉમેરો
            </button>
          )}
        </div>
      </div>

      {/* Customer summary card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card-container md:col-span-2">
          <h4 className="text-xs text-muted-foreground uppercase font-semibold">ગ્રાહક વિગતો (Customer Info)</h4>
          <p className="text-sm mt-2 text-muted-foreground leading-relaxed">
            {customer.address ? `સરનામું: ${customer.address}` : 'કોઈ સરનામું નથી'}
          </p>
        </div>
        <div className="card-container flex flex-col justify-between border-l-4 border-l-primary bg-secondary/10">
          <p className="text-xs text-muted-foreground uppercase font-semibold">કુલ બાકી સિલ્લક</p>
          <h3 className={`text-xl font-bold mt-2 ${runningBalance >= 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
            {runningBalance !== 0 ? formatCurrency(runningBalance) : 'સિલ્લક સરભર (૦)'}
          </h3>
        </div>
      </div>

      {/* Sub Tabs Selection */}
      <div className="flex border-b border-border gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveSubTab('ledger')}
          className={`px-4 py-2 text-xs font-bold transition-all relative border-b-2 ${activeSubTab === 'ledger' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
        >
          ખાતાવહી મેળ (Ledger)
        </button>
        <button
          onClick={() => setActiveSubTab('cash')}
          className={`px-4 py-2 text-xs font-bold transition-all relative border-b-2 ${activeSubTab === 'cash' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
        >
          રોકડ મેળ (Cash Book)
        </button>
        <button
          onClick={() => setActiveSubTab('bank')}
          className={`px-4 py-2 text-xs font-bold transition-all relative border-b-2 ${activeSubTab === 'bank' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
        >
          બેંક મેળ (Bank Book)
        </button>
      </div>

      {activeSubTab === 'ledger' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Entry creation form */}
          {showForm && (
            <div className="card-container border border-primary/20 bg-primary/5 p-6 duration-200">
              <h3 className="font-bold text-sm mb-4 flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-primary" /> નવી જર્નલ એન્ટ્રી
              </h3>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground font-medium">તારીખ</label>
                    <input
                      type="date"
                      className="input-field py-1.5"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground font-medium">એન્ટ્રી ટાઇપ</label>
                    <select
                      className="input-field py-1.5"
                      value={entryType}
                      onChange={(e) => setEntryType(e.target.value)}
                    >
                      <option value="debit">ઉધાર (Debit) - આપવાના / વેચેલ સામાન</option>
                      <option value="credit">જમા (Credit) - મળેલ રોકડ / પેમેન્ટ</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground font-medium">રકમ (રૂપિયા)</label>
                    <input
                      type="number"
                      placeholder="0.00"
                      className="input-field py-1.5"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground font-medium">ચુકવણી પ્રકાર (Payment Type)</label>
                    <select
                      className="input-field py-1.5"
                      value={paymentType}
                      onChange={(e) => setPaymentType(e.target.value)}
                    >
                      <option value="cash">રોકડ (Cash)</option>
                      <option value="bank">બેંક / ચેક (Bank)</option>
                    </select>
                  </div>

                  {paymentType === 'bank' && (
                    <>
                      <div className="space-y-1">
                        <label className="text-xs text-muted-foreground font-medium">ચેક નંબર</label>
                        <input
                          type="text"
                          placeholder="Cheque No"
                          className="input-field py-1.5"
                          value={chequeNo}
                          onChange={(e) => setChequeNo(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-muted-foreground font-medium">બેંકનું નામ</label>
                        <input
                          type="text"
                          placeholder="Bank Name"
                          className="input-field py-1.5"
                          value={bankName}
                          onChange={(e) => setBankName(e.target.value)}
                        />
                      </div>
                    </>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground font-medium">વર્ણન (Description / વિગત)</label>
                  <input
                    type="text"
                    placeholder="એન્ટ્રીની વિગત લખો (દા.ત. ૨ કેરેટ રફ વેચાણ)"
                    className="input-field py-1.5"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button 
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="btn-secondary text-xs py-1.5"
                  >
                    રદ કરો
                  </button>
                  <button 
                    type="submit"
                    className="btn-primary text-xs py-1.5"
                  >
                    એન્ટ્રી સેવ કરો
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Ledger Table */}
          <div className="card-container p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-secondary/40 border-b border-border text-xs uppercase tracking-wider font-semibold text-muted-foreground">
                    <th className="px-6 py-4">તારીખ (Date)</th>
                    <th className="px-6 py-4">વિગત (Description)</th>
                    <th className="px-6 py-4">પ્રકાર (Payment)</th>
                    <th className="px-6 py-4 text-right text-rose-500">ઉધાર (Debit)</th>
                    <th className="px-6 py-4 text-right text-emerald-500">જમા (Credit)</th>
                    <th className="px-6 py-4 text-right">બાકી સિલક (Running Balance)</th>
                    <th className="px-6 py-4 text-center">ક્રિયા (Action)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-sm">
                  {loading ? (
                    <tr>
                      <td colSpan="7" className="px-6 py-8 text-center text-muted-foreground">
                        લોડ થઈ રહ્યું છે...
                      </td>
                    </tr>
                  ) : entries.length > 0 ? (
                    entries.map((entry) => (
                      <tr key={entry.id} className="hover:bg-secondary/15 transition-colors">
                        <td className="px-6 py-4 text-xs whitespace-nowrap text-muted-foreground">
                          <span className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-primary" /> {toGujaratiDigits(formatDateForDisplay(entry.date))}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-foreground font-medium max-w-sm truncate">
                          {entry.description || <span className="text-muted-foreground/30 font-light italic">કોઈ વિગત નથી</span>}
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-secondary text-secondary-foreground border border-border/80">
                            {entry.payment_type === 'cash' ? 'રોકડ (Cash)' : 'બેંક / ચેક (Bank)'}
                            {entry.cheque_no && ` [${toGujaratiDigits(entry.cheque_no)}]`}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right text-rose-500 font-semibold">
                          {entry.debit > 0 ? formatCurrency(entry.debit) : '-'}
                        </td>
                        <td className="px-6 py-4 text-right text-emerald-500 font-semibold">
                          {entry.credit > 0 ? formatCurrency(entry.credit) : '-'}
                        </td>
                        <td className={`px-6 py-4 text-right font-bold ${entry.runningBal >= 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                          {formatCurrency(entry.runningBal)}
                        </td>
                        <td className="px-6 py-4 text-center">
                          <button
                            title="ડીલીટ"
                            onClick={() => handleDelete(entry)}
                            className="p-1 text-rose-500 hover:bg-rose-500/10 rounded transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="7" className="px-6 py-12 text-center text-muted-foreground">
                        ખાતાવહી હજુ કોરી છે. નવી એન્ટ્રી ઉમેરવા ઉપર "નવી એન્ટ્રી ઉમેરો" બટન દબાવો.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'cash' && (
        <div className="card-container p-0 overflow-hidden animate-in fade-in duration-200">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-secondary/40 border-b border-border text-xs uppercase tracking-wider font-semibold text-muted-foreground">
                  <th className="px-6 py-4">તારીખ (Date)</th>
                  <th className="px-6 py-4">વિગત (Description)</th>
                  <th className="px-6 py-4">વ્યવહાર (Type)</th>
                  <th className="px-6 py-4 text-right text-emerald-500">આવક (+)</th>
                  <th className="px-6 py-4 text-right text-rose-500">જાવક (-)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {loading ? (
                  <tr>
                    <td colSpan="5" className="px-6 py-8 text-center text-muted-foreground">
                      લોડ થઈ રહ્યું છે...
                    </td>
                  </tr>
                ) : cashEntries.length > 0 ? (
                  cashEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-secondary/15 transition-colors">
                      <td className="px-6 py-4 text-xs whitespace-nowrap text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-primary" /> {toGujaratiDigits(formatDateForDisplay(entry.date))}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-medium text-foreground max-w-md truncate">
                        {entry.description || <span className="text-muted-foreground/30 font-light italic">કોઈ વિગત નથી</span>}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${entry.type === 'in' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
                          {entry.type === 'in' ? 'રોકડ આવક' : 'રોકડ જાવક'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right text-emerald-500 font-semibold">
                        {entry.type === 'in' ? formatCurrency(entry.amount, true) : '-'}
                      </td>
                      <td className="px-6 py-4 text-right text-rose-500 font-semibold">
                        {entry.type === 'out' ? formatCurrency(entry.amount, true) : '-'}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="px-6 py-12 text-center text-muted-foreground">
                      રોકડ મેળમાં આ ગ્રાહકનો કોઈ વ્યવહાર મળ્યો નથી.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'bank' && (
        <div className="card-container p-0 overflow-hidden animate-in fade-in duration-200">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-secondary/40 border-b border-border text-xs uppercase tracking-wider font-semibold text-muted-foreground">
                  <th className="px-6 py-4">તારીખ (Date)</th>
                  <th className="px-6 py-4">બેંક વિગતો (Bank Details)</th>
                  <th className="px-6 py-4">ચેક નંબર (Cheque No)</th>
                  <th className="px-6 py-4">સ્ટેટસ (Status)</th>
                  <th className="px-6 py-4 text-right text-emerald-500">જમા (+)</th>
                  <th className="px-6 py-4 text-right text-rose-500">ઉપાડ (-)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-8 text-center text-muted-foreground">
                      લોડ થઈ રહ્યું છે...
                    </td>
                  </tr>
                ) : bankEntries.length > 0 ? (
                  bankEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-secondary/15 transition-colors">
                      <td className="px-6 py-4 text-xs whitespace-nowrap text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-primary" /> {toGujaratiDigits(formatDateForDisplay(entry.date))}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-medium text-foreground">
                        <div className="flex flex-col">
                          <span>{entry.description || 'બેંક વ્યવહાર'}</span>
                          {entry.bank_name && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                              <Landmark className="w-3 h-3 text-indigo-400" /> {entry.bank_name}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs">
                        {entry.cheque_no ? toGujaratiDigits(entry.cheque_no) : <span className="text-muted-foreground/30 font-sans">-</span>}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${entry.status === 'cleared' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-500 border border-amber-500/20'}`}>
                          {entry.status === 'cleared' ? 'ક્લિયર (Cleared)' : 'પેન્ડિંગ (Pending)'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right text-emerald-500 font-semibold">
                        {entry.type === 'deposit' ? formatCurrency(entry.amount, true) : '-'}
                      </td>
                      <td className="px-6 py-4 text-right text-rose-500 font-semibold">
                        {entry.type === 'withdrawal' ? formatCurrency(entry.amount, true) : '-'}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="6" className="px-6 py-12 text-center text-muted-foreground">
                      બેંક મેળમાં આ ગ્રાહકનો કોઈ વ્યવહાર મળ્યો નથી.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
